import * as THREE from './vendor/three.module.min.js';
import { CanvasView, paintRoads } from './canvas-view.js?v=32';
import RAPIER from './vendor/rapier.es.js';
import { Net, cleanCode, MAX_GUESTS, useOwnPeerServer } from './net.js?v=32';
import { Cloud } from './cloud.js?v=32';
import qrcode from './vendor/qrcode.mjs?v=32';
import { GEO } from './city-geo.js?v=32';
import { WARDS, WARD_ORDER, ordinal } from './wards.js?v=32';

/* ================= helpers ================= */
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a), ri=(a,b)=>Math.floor(rnd(a,b+1)), pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const TAU=Math.PI*2;
function shade(hex,f){const n=parseInt(hex.slice(1),16);let r=n>>16,gg=n>>8&255,b=n&255;
  const t=f<0?0:255,p=Math.abs(f);r=Math.round((t-r)*p+r);gg=Math.round((t-gg)*p+gg);b=Math.round((t-b)*p+b);
  return '#'+((1<<24)+(r<<16)+(gg<<8)+b).toString(16).slice(1);}
function hash(a,b,s=0){const n=Math.sin(a*127.1+b*311.7+s*74.7)*43758.5453123;return n-Math.floor(n);}

/* ================= world rules (same as 2D) ================= */
const BLOCK=320,ROAD=80,N=8,WBASE=N*BLOCK+(N+1)*ROAD,R0=16,RMAX=170,G=0.11;
let W=WBASE;   // world size: the towns and cities use WBASE, a ward level grows it (setW) so the ward has as much land as Chicago
const T={
  cone:{w:10,d:10,h:14,pts:1}, hydrant:{w:10,d:10,h:14,pts:1}, trash:{w:14,d:14,h:16,pts:2},
  ball:{w:12,d:12,h:12,pts:1}, duck:{w:12,d:12,h:12,pts:2}, mailbox:{w:12,d:12,h:18,pts:2},
  lamp:{w:8,d:8,h:48,pts:2}, bench:{w:28,d:10,h:12,pts:3}, bush:{w:22,d:22,h:16,pts:3},
  car:{w:38,d:20,h:20,pts:8}, tree:{w:34,d:34,h:40,pts:6}, bus:{w:64,d:24,h:22,pts:20},
  house:{w:70,d:60,h:42,pts:30}, shop:{w:96,d:80,h:50,pts:50}, fountain:{w:70,d:70,h:26,pts:40},
  tower:{w:130,d:130,h:150,pts:120},
  pigeon:{w:8,d:8,h:8,pts:1}, flower:{w:10,d:10,h:14,pts:1}, sign:{w:9,d:9,h:34,pts:2}, bike:{w:22,d:8,h:12,pts:3},
  cat:{w:14,d:8,h:13,pts:3}, dog:{w:18,d:9,h:14,pts:4}, picnic:{w:26,d:20,h:10,pts:4}, cart:{w:26,d:14,h:34,pts:5},
  phone:{w:14,d:14,h:33,pts:4}, dumpster:{w:28,d:16,h:16,pts:6}, slide:{w:36,d:14,h:22,pts:8}, swings:{w:40,d:18,h:27,pts:10},
  icecream:{w:44,d:22,h:38,pts:14}, garbage:{w:52,d:24,h:24,pts:18}, fire:{w:60,d:24,h:28,pts:22},
  carousel:{w:80,d:80,h:58,pts:70}, ferris:{w:130,d:90,h:135,pts:160},
  rowhouse:{w:26,d:44,h:44,pts:12},
  person:{w:6,d:6,h:16,pts:1}, median:{w:60,d:10,h:8,pts:4},
  rocket:{w:60,d:60,h:150,pts:70}, duckstatue:{w:90,d:80,h:90,pts:80}, bean:{w:130,d:80,h:54,pts:90}, dino:{w:150,d:50,h:112,pts:110},
  supertall:{w:130,d:130,h:580,pts:600,rr:215},
  // city landmarks and themed things
  willis:{w:120,d:120,h:560,pts:650,rr:230}, grave:{w:7,d:4,h:13,pts:1}, mausoleum:{w:24,d:30,h:28,pts:4}, monument:{w:16,d:16,h:48,pts:3}, cemgate:{w:92,d:20,h:58,pts:4}, cfence:{w:40,d:3,h:11,pts:1}, speedboat:{w:34,d:13,h:11,pts:3}, sailboat:{w:40,d:14,h:54,pts:3}, tug:{w:46,d:18,h:28,pts:3}, watertaxi:{w:56,d:16,h:17,pts:3}, tourboat:{w:80,d:22,h:18,pts:3}, yacht:{w:72,d:20,h:26,pts:3}, cityhall:{w:162,d:178,h:102,pts:4}, hancock:{w:100,d:100,h:480,pts:500,rr:205}, buckingham:{w:150,d:150,h:52,pts:120},
  empire:{w:110,d:110,h:550,pts:600,rr:225}, chrysler:{w:96,d:96,h:470,pts:450,rr:190}, liberty:{w:96,d:96,h:235,pts:500,rr:210}, billboard:{w:42,d:8,h:52,pts:15},
  capitol:{w:260,d:150,h:185,pts:700,rr:235}, wamonument:{w:44,d:44,h:375,pts:450,rr:200}, lincoln:{w:150,d:100,h:72,pts:150}, whitehouse:{w:150,d:96,h:64,pts:130},
  bigben:{w:64,d:64,h:362,pts:450,rr:200}, towerbridge:{w:280,d:60,h:165,pts:700,rr:240}, eye:{w:200,d:60,h:215,pts:600,rr:215}, stpauls:{w:150,d:110,h:156,pts:180},
  tokyotower:{w:130,d:130,h:340,pts:600,rr:225}, skytree:{w:100,d:100,h:602,pts:800,rr:245}, pagoda:{w:74,d:74,h:152,pts:90}, torii:{w:84,d:14,h:66,pts:40},
  sakura:{w:34,d:34,h:40,pts:6}, vending:{w:12,d:10,h:24,pts:3}, postbox:{w:10,d:10,h:20,pts:2},
  taxi:{w:38,d:20,h:22,pts:8}, cab:{w:38,d:20,h:24,pts:8}, dbus:{w:64,d:24,h:40,pts:25}, robot:{w:120,d:90,h:330,pts:700,rr:225}, stadium:{w:286,d:286,h:82,pts:800,rr:235},
  diner:{w:84,d:60,h:42,pts:35}, gas:{w:110,d:90,h:40,pts:55}, apartment:{w:100,d:80,h:100,pts:65},
  firestation:{w:104,d:84,h:72,pts:70}, school:{w:130,d:100,h:70,pts:90}, office:{w:116,d:116,h:230,pts:150},
  bungalow:{w:40,d:54,h:34,pts:25}, threeflat:{w:36,d:52,h:48,pts:32}, brownstone:{w:26,d:50,h:58,pts:26}, tenement:{w:44,d:56,h:94,pts:40}, nysetback:{w:90,d:90,h:340,pts:160},
  federal:{w:110,d:80,h:64,pts:70}, dcrow:{w:24,d:46,h:42,pts:14}, terrace:{w:26,d:46,h:66,pts:20}, victorian:{w:40,d:50,h:52,pts:30}, pub:{w:46,d:40,h:44,pts:30},
  gherkin:{w:84,d:84,h:250,pts:300,rr:160}, shard:{w:90,d:90,h:430,pts:600,rr:225}, jhouse:{w:38,d:36,h:30,pts:14}, pencil:{w:24,d:30,h:84,pts:30}, konbini:{w:56,d:40,h:30,pts:25},
  tkapt:{w:60,d:44,h:80,pts:50}, tlight:{w:10,d:6,h:46,pts:5}, flr:{w:66,d:66,h:14,pts:9}, flrbase:{w:66,d:66,h:14,pts:9}, flrtop:{w:66,d:66,h:14,pts:12}, stk:{w:66,d:66,h:140,pts:0}, stkcluster:{w:250,d:250,h:150,pts:0},
  apt:{w:50,d:50,h:12,pts:7}, aptb:{w:50,d:50,h:12,pts:7}, aptt:{w:50,d:50,h:12,pts:9}, slab:{w:110,d:46,h:14,pts:12}, slabb:{w:110,d:46,h:14,pts:12}, slabt:{w:110,d:46,h:14,pts:14},
  gls:{w:80,d:80,h:16,pts:12}, glsb:{w:80,d:80,h:16,pts:12}, glst:{w:80,d:80,h:16,pts:16}, stp1:{w:84,d:84,h:14,pts:12}, stp2:{w:66,d:66,h:14,pts:9}, stp3:{w:48,d:48,h:14,pts:7},
  book:{w:72,d:48,h:10,pts:6},
  rhf:{w:26,d:42,h:11,pts:3}, rhb:{w:26,d:42,h:11,pts:3}, rht:{w:26,d:42,h:11,pts:4}, bsf:{w:26,d:40,h:11,pts:3}, bsb:{w:26,d:40,h:11,pts:3}, bst:{w:26,d:40,h:11,pts:4},
  tef:{w:26,d:42,h:11,pts:3}, teb:{w:26,d:42,h:11,pts:3}, tet:{w:26,d:42,h:11,pts:4}, dcf:{w:24,d:40,h:10,pts:3}, dcb:{w:24,d:40,h:10,pts:3}, dct:{w:24,d:40,h:10,pts:4},
  tnf:{w:44,d:48,h:11,pts:5}, tnb:{w:44,d:48,h:11,pts:5}, tnt:{w:44,d:48,h:11,pts:6}, pcf:{w:22,d:28,h:10,pts:3}, pcb:{w:22,d:28,h:10,pts:3}, pct:{w:22,d:28,h:10,pts:4},
  R_rowhouse:{w:26,d:44,h:80,pts:0}, R_brownstone:{w:26,d:50,h:90,pts:0}, R_terrace:{w:26,d:46,h:100,pts:0}, R_dcrow:{w:24,d:46,h:70,pts:0}, R_tenement:{w:44,d:56,h:120,pts:0}, R_pencil:{w:24,d:30,h:120,pts:0}, ctn:{w:80,d:30,h:26,pts:10},
  S_office:{w:66,d:66,h:140,pts:0}, S_apt:{w:50,d:50,h:140,pts:0}, S_slab:{w:110,d:46,h:100,pts:0}, S_glass:{w:80,d:80,h:200,pts:0}, S_step:{w:84,d:84,h:180,pts:0}, S_books:{w:74,d:52,h:110,pts:0}, S_box:{w:82,d:32,h:80,pts:0}, arena:{w:230,d:190,h:80,pts:420}, hospital:{w:220,d:170,h:116,pts:400}, mallblock:{w:242,d:174,h:60,pts:380}, condo:{w:210,d:190,h:216,pts:450}, garage:{w:200,d:182,h:64,pts:300}, twin:{w:212,d:182,h:409,pts:600}, castle:{w:140,d:140,h:150,pts:400,rr:180},
};
// Chicago ward landmarks (ward levels)
Object.assign(T,{wrigley:{w:250,d:230,h:70,pts:800,rr:235}, soldier:{w:270,d:220,h:78,pts:800,rr:235}, fieldmuseum:{w:150,d:100,h:72,pts:150}, mccormick:{w:230,d:190,h:80,pts:420},
  lvarch:{w:120,d:22,h:70,pts:120}, mexart:{w:130,d:96,h:52,pts:120}, mural:{w:44,d:8,h:24,pts:5}, pylon:{w:12,d:12,h:44,pts:4},
  terminal:{w:300,d:120,h:56,pts:600,rr:235}, atctower:{w:56,d:56,h:230,pts:300,rr:180}, plane:{w:120,d:110,h:34,pts:120}, trumptower:{w:96,d:96,h:520,pts:600,rr:225}});
// size for eating comes from the footprint only, so a landmark goes down as soon as its base fits in the hole (rr just marks landmarks)
const VEH_K=new Set(['car','taxi','cab','bus','dbus','fire','garbage','icecream','speedboat','sailboat','tug','watertaxi','tourboat','yacht']);
for(const k in T){T[k].r=Math.hypot(T[k].w,T[k].d)/2*0.75;T[k].k=k;if(T[k].rr)T[k].pts=Math.max(40,Math.round(T[k].pts*Math.min(1,T[k].r/120)));
  if(T[k].rr){const sc=Math.min(2.2,Math.max(1,96/T[k].r));if(sc>1.01){T[k].sc=sc;T[k].w*=sc;T[k].d*=sc;T[k].h*=sc;T[k].r*=sc;}}
  if(T[k].pts){const r=T[k].r;T[k].pts=VEH_K.has(k)?3:k==='median'?2:r<10?1:r<22?2:4;}}   // Hole.io style: small stuff 1-2, vehicles 3, anything building-sized 4
const UNLOCKS=[['car','','You can gobble CARS!'],['tree','','Now TREES!'],['icecream','','ICE CREAM TRUCKS!'],['garbage','','GARBAGE TRUCKS!'],
  ['fire','','FIRE TRUCKS!'],['bus','','BUSES are yummy now!'],['rowhouse','','ROW HOUSES!'],['house','','You can eat HOUSES!'],['carousel','','The CAROUSEL!'],
  ['shop','','STORES too!'],['diner','','DINERS!'],['apartment','','APARTMENTS!'],['gas','','GAS STATIONS!'],
  ['firestation','','FIRE STATIONS!'],['school','','SCHOOLS!'],['office','','GLASS TOWERS!'],['rocket','','ROCKET STATUES!'],['duckstatue','','The GIANT DUCK!'],
  ['bean','','The BIG SILVER BEAN!'],['dino','','The DINOSAUR!'],['supertall','','MEGA TOWERS!'],
  ['taxi','','TAXIS!'],['cab','','BLACK CABS!'],['dbus','','DOUBLE-DECKERS!'],['billboard','','BILLBOARDS!'],['torii','','The TORII GATE!'],
  ['pagoda','','The PAGODA!'],['buckingham','','BUCKINGHAM FOUNTAIN!'],['whitehouse','','The WHITE HOUSE!'],['lincoln','','The LINCOLN MEMORIAL!'],
  ['stpauls','',"ST PAUL'S!"],['chrysler','','The CHRYSLER BUILDING!'],['wamonument','','The WASHINGTON MONUMENT!'],['bigben','','BIG BEN!'],
  ['hancock','','The HANCOCK!'],['liberty','','The STATUE OF LIBERTY!'],['eye','','The LONDON EYE!'],['empire','','The EMPIRE STATE!'],
  ['tokyotower','','TOKYO TOWER!'],['speedboat','','SPEEDBOATS!'],['sailboat','','SAILBOATS!'],['tug','','TUGBOATS!'],['watertaxi','','WATER TAXIS!'],['yacht','','YACHTS!'],['tourboat','','TOUR BOATS!'],['grave','','GRAVESTONES!'],['mausoleum','','MAUSOLEUMS!'],['monument','','MONUMENTS!'],['cemgate','','ROSEHILL GATE!'],['willis','','WILLIS TOWER!'],['cityhall','','CITY HALL!'],['capitol','','The CAPITOL!'],['towerbridge','','TOWER BRIDGE!'],['skytree','','The SKYTREE!'],['robot','','The GIANT ROBOT!'],['stadium','','The STADIUM!'],['fountain','','Fountains!'],['ferris','','The FERRIS WHEEL!!'],['tower','','SKYSCRAPERS!!'],['bungalow','','BUNGALOWS!'],['threeflat','','THREE-FLATS!'],['brownstone','','BROWNSTONES!'],['tenement','','TENEMENTS!'],['nysetback','','ART DECO TOWERS!'],['federal','','GOVERNMENT BUILDINGS!'],['dcrow','','PAINTED ROWHOUSES!'],['terrace','','TERRACE HOUSES!'],['victorian','','VICTORIAN HOUSES!'],['pub','','PUBS!'],['gherkin','','The GHERKIN!'],['shard','','The SHARD!'],['jhouse','','JAPANESE HOUSES!'],['pencil','','PENCIL BUILDINGS!'],['konbini','','CORNER STORES!'],['tkapt','','APARTMENT BLOCKS!'],['castle','','The CASTLE!'],['tlight','','TRAFFIC LIGHTS!'],['flr','','TOWER FLOORS! Knock them over!'],['apt','','APARTMENT FLOORS!'],['rhf','','ROW HOUSE FLOORS!'],['bsf','','BROWNSTONE FLOORS!'],['tef','','TERRACE FLOORS!'],['dcf','','ROWHOUSE FLOORS!'],['tnf','','TENEMENT FLOORS!'],['pcf','','PENCIL TOWER FLOORS!'],['book','','GIANT BOOKS!'],['ctn','','SHIPPING CONTAINERS!'],['gls','','GLASS TOWER FLOORS!'],['slab','','SLAB BLOCKS!'],['stp1','','WEDDING-CAKE TOWERS!'],['garage','','PARKING GARAGES!'],['hospital','','HOSPITALS!'],['condo','','CONDO TOWERS!'],['twin','','TWIN TOWERS!'],['mallblock','','SHOPPING MALLS!'],['arena','','ARENAS!'],['wrigley','','WRIGLEY FIELD!'],['soldier','','SOLDIER FIELD!'],['fieldmuseum','','The FIELD MUSEUM!'],['mccormick','','McCORMICK PLACE!'],['lvarch','','The LITTLE VILLAGE ARCH!'],['mexart','','The MEXICAN ART MUSEUM!'],['mural','','MURALS!'],['pylon','','RAINBOW PYLONS!'],['terminal','',"O'HARE TERMINALS!"],['atctower','','The CONTROL TOWER!'],['plane','','AIRPLANES!'],['trumptower','','TRUMP TOWER!']].sort((a,b)=>T[a[0]].r-T[b[0]].r);
let UNL=UNLOCKS;   // only the unlocks this map actually has
const WSPD={duck:[10,25],dog:[18,42],cat:[8,22],pigeon:[6,16],person:[10,20]};
const CAR_COLS=['#e74c3c','#3498db','#2ecc71','#9b59b6','#f1c40f','#ecf0f1','#ff8c42','#1abc9c'];
const ROOFS=['#c0392b','#8e4b2f','#5d6d7e','#2e4053','#a04000','#b5523b'];
const WALLS=['#ffe6a7','#ffd1dc','#cde7ff','#d5f5d0','#f6e3c6','#e8d9ff'];
const SHOPS=['#ff8a80','#80d8ff','#ffd180','#b9f6ca','#ea80fc','#ffab91'];
const TOWERS=['#7f8c8d','#5d7fa3','#6c7a89','#4f6d7a','#8a8fb0'];
const TOWER_H=[125,155,140,175,148];
const OFFICE_H=[195,215,235],APT_H=[70,86,78],SUPER_H=[360,400];
const VARIANTS={billboard:6,vending:3,person:8,supertall:2,rowhouse:8,diner:3,apartment:3,office:3,car:8,ball:3,tree:4,bush:2,house:6,shop:6,tower:5,flower:3,bike:2,cat:3,dog:3,cart:2,swings:2,slide:2,bungalow:4,threeflat:3,brownstone:3,tenement:3,nysetback:2,federal:2,dcrow:6,terrace:3,victorian:3,pub:3,jhouse:4,pencil:4,konbini:3,tkapt:2,tlight:2,flr:6,flrbase:6,flrtop:6,apt:5,aptb:5,aptt:5,slab:4,slabb:4,slabt:4,gls:4,glsb:4,glst:4,stp1:4,stp2:4,stp3:4,book:9,ctn:6,rhf:8,rhb:8,rht:8,bsf:3,bsb:3,bst:3,tef:3,teb:3,tet:3,dcf:6,dcb:6,dct:6,tnf:3,tnb:3,tnt:3,pcf:4,pcb:4,pct:4,arena:2,hospital:2,mallblock:2,condo:3,garage:2,twin:2};

/* ================= maps =================
   grid is 7x7 blocks: i = west(0)..east(6), j = north(0)..south(6). Camera looks north. */
const mixDefault=null;
const CITIES={
  town:{name:'Gobble Town',emoji:''},
  chicago:{name:'Chicago',emoji:'',plan:()=>PLANS.chicago(),cars:['car','car','car','car','taxi','icecream','garbage','fire'],bus:'bus'},
  newyork:{name:'New York',emoji:'',plan:()=>PLANS.newyork(),cars:['taxi','taxi','taxi','taxi','car','car','garbage','fire'],bus:'bus'},
  dc:{name:'Washington DC',emoji:'',plan:()=>PLANS.dc(),sakura:true,cars:['car','car','car','car','icecream','garbage','fire'],bus:'bus'},
  london:{name:'London',emoji:'',plan:()=>PLANS.london(),left:true,extra:['postbox','phone'],cars:['car','car','cab','cab','cab','garbage','fire'],bus:'dbus'},
  tokyo:{name:'Tokyo',emoji:'',plan:()=>PLANS.tokyo(),left:true,sakura:true,extra:['vending'],cars:['car','car','car','taxi','car','garbage','fire'],bus:'bus'},
};
// Chicago ward levels: each ward is its own map, played as that ward's alder
for(const id of WARD_ORDER){const w=WARDS[id];CITIES[id]={name:ordinal(w.n)+' Ward',ward:w,plan:()=>PLANS.ward(id),cars:['car','car','car','car','taxi','icecream','garbage','fire'],bus:'bus',
  extra:w.n===25?['mural','cart']:null};}
let cityId='town';try{cityId=localStorage.getItem('gobbleMap')||'town';}catch(e){}if(!CITIES[cityId])cityId='town';
const savedWard=CITIES[cityId].ward?cityId:null;if(savedWard)cityId='town';   // a ward comes back once the home server says it's David
// City progress: single player starts in Gobble Town and finishing 1st in a city unlocks the next one.
// Beaten cities are saved on this phone. Single player can pick any beaten city plus the next one to win;
// Play with friends can pick Gobble Town and any beaten city.
const CITY_ORDER=['town','chicago','newyork','dc','london','tokyo'];
let beaten=new Set();try{beaten=new Set(JSON.parse(localStorage.getItem('gobbleBeat')||'[]').filter(c=>CITIES[c]));}catch(e){}
// the cities and the wards are two separate ladders: win one to open the next one on the same ladder
const ORD=id=>CITIES[id]&&CITIES[id].ward?WARD_ORDER:CITY_ORDER;
// The ward levels are still being built: only David, signed in on the home server, sees and plays them.
const WARD_TESTERS=['david'];
const wardsOk=()=>!!(Cloud.on&&Cloud.player&&WARD_TESTERS.includes(String(Cloud.player.claimed||'').trim().toLowerCase()));
function cityOpen(id,friends){if(CITIES[id]&&CITIES[id].ward&&!wardsOk())return false;const O=ORD(id),i=O.indexOf(id);if(i<=0||beaten.has(id))return true;return !friends&&beaten.has(O[i-1]);}
function beatCity(id){if(beaten.has(id))return null;beaten.add(id);try{localStorage.setItem('gobbleBeat',JSON.stringify([...beaten]));}catch(e){}cloudDirty();
  const O=ORD(id),nx=O[O.indexOf(id)+1];return nx&&!beaten.has(nx)?nx:null;}
let city=CITIES[cityId];
let objs=[],blocks=[];
function mk(k,x,y,o){if(k==='tree'&&city.sakura&&Math.random()<.55)k='sakura';const t=T[k];
  const ob={k,t,x,y,w:t.w,d:t.d,h:t.h,r:t.r,pts:isBld(t)?Math.max(1,Math.round(t.pts*PTS_SCALE)):t.pts,vx:0,vy:0,fall:null,gone:false,v:0,yaw:0,spin:rnd(-1,1)};
  if(VARIANTS[k])ob.v=ri(0,VARIANTS[k]-1);
  if(['tree','bush','ball','flower','carousel','cat','dog','pigeon','duck'].includes(k))ob.yaw=rnd(0,TAU);
  if(['bench','mailbox','sign','phone','dumpster','cart','bike','picnic','swings','slide'].includes(k))ob.yaw=pick([0,Math.PI/2,Math.PI,-Math.PI/2]);
  if(o)Object.assign(ob,o);
  if(k==='tower')ob.h=TOWER_H[ob.v]+12;
  if(k==='office')ob.h=OFFICE_H[ob.v]+16;
  if(k==='supertall')ob.h=SUPER_H[ob.v]+190;
  if(k==='apartment')ob.h=APT_H[ob.v]+14;
  ob.tilt=0;ob.tv=0;ob.tgt=0;ob.spawnT=1;
  if(ob.vert){const s=ob.w;ob.w=ob.d;ob.d=s;}
  objs.push(ob);return ob;}
function fits(list,x,y,w,d){return list.every(o=>Math.abs(o.x-x)>(o.w+w)/2+4||Math.abs(o.y-y)>(o.d+d)/2+4);}
function place(list,k,x0,y0,x1,y1,extra){const t=T[k];
  for(let i=0;i<25;i++){const x=rnd(x0+t.w/2,x1-t.w/2),y=rnd(y0+t.d/2,y1-t.d/2);
    if(fits(list,x,y,t.w,t.d)){const o=mk(k,x,y,extra);list.push(o);return o;}}return null;}

function genTown(){
  setW(city.ward?wardW(city.ward):WBASE);
  objs=[];blocks=[];CITYGEO=null;LOTS=[];PTS_SCALE=1;
  if(city.plan){genCity();return;}
  const mid=(N-1)/2,fun=new Set(),C=city,isTown=!C.special;
  const civic=new Set();let stadiumAt=null,robotAt=null,superLeft=isTown?2:0;const sculpts=isTown?['bean','duckstatue','dino','rocket'].sort(()=>Math.random()-.5):[];
  while(isTown&&fun.size<2){const i=ri(0,N-1),j=ri(0,N-1);if(!(i===mid&&j===mid))fun.add(i+','+j);}
  if(isTown)do{stadiumAt=ri(1,N-2)+','+ri(1,N-2);}while(stadiumAt===mid+','+mid||fun.has(stadiumAt));
  while(civic.size<(isTown?2:1)){const i=ri(0,N-1),j=ri(0,N-1),k=i+','+j;if(!(i===mid&&j===mid)&&!fun.has(k)&&k!==stadiumAt&&!(C.special&&C.special[k])&&!(C.water&&C.water(i,j)))civic.add(k);}
  const wander=(list,k,x0,y0,x1,y1)=>place(list,k,x0,y0,x1,y1,{wb:[x0,y0,x1,y1],moveT:rnd(0,1)});
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const bx=ROAD+i*(BLOCK+ROAD),by=ROAD+j*(BLOCK+ROAD);
    const dc=Math.hypot(i-mid,j-mid);
    let type;const key=i+','+j,sp=C.special&&C.special[key];
    if(sp)type=sp[0];
    else if(C.water&&C.water(i,j))type='water';
    else if(isTown&&i===mid&&j===mid)type='park';
    else if(fun.has(i+','+j))type='fun';
    else if(civic.has(i+','+j))type='civic';
    else if(stadiumAt===i+','+j)type='stadium';
    else if(C.mix)type=C.mix(dc,Math.random());
    else{const r=Math.random();
      if(dc<1.6)type=r<.55?'downtown':r<.85?'shops':'park';
      else if(dc<2.6)type=r<.2?'downtown':r<.5?'shops':r<.65?'houses':r<.82?'rows':'park';
      else type=r<.45?'houses':r<.67?'rows':r<.87?'park':'shops';}
    blocks.push({x:bx,y:by,type,i,j});
    const list=[],x0=bx+16,y0=by+16,x1=bx+BLOCK-16,y1=by+BLOCK-16,cs=(x1-x0)/2;
    const cell=(ci,cj)=>[x0+(ci+.5)*cs,y0+(cj+.5)*cs];
    const lm=sp?sp.slice(1):[];
    for(const k of lm)list.push(mk(k,bx+BLOCK/2,by+BLOCK/2));
    if(type==='water')continue;            // rivers, lakes and bays: nothing on them but bridges and landmarks
    if(type==='plaza'||type==='mall'||type==='times'||type==='temple'){
      const pk=type==='temple'?'sakura':'tree',nT=type==='mall'?ri(2,4):type==='times'?ri(1,2):ri(4,7);
      for(let n=nT;n--;)place(list,pk,x0,y0,x1,y1);
      if(type==='times')for(let n=ri(7,10);n--;)place(list,'billboard',x0,y0,x1,y1);
      for(let n=type==='times'?2:ri(2,4);n--;)place(list,'bench',x0,y0,x1,y1);
      for(let n=ri(2,4);n--;)place(list,'flower',x0,y0,x1,y1);
      for(let n=ri(1,2);n--;)place(list,'trash',x0,y0,x1,y1);
      if(type!=='temple'&&Math.random()<.6)place(list,'cart',x0,y0,x1,y1);
      for(let n=ri(3,5);n--;)wander(list,'pigeon',x0,y0,x1,y1);
      for(let n=type==='times'?ri(8,12):ri(3,6);n--;)wander(list,'person',x0,y0,x1,y1);
      if(C.extra)for(let n=ri(1,2);n--;)place(list,pick(C.extra),x0,y0,x1,y1);
    }else if(type==='park'){
      // park centerpiece: a fountain or a big sculpture; one park gets the giant robot
      if(lm.length){}
      else if(isTown&&!robotAt&&!(i===mid&&j===mid)){robotAt=i+','+j;list.push(mk('robot',bx+BLOCK/2,by+BLOCK/2));}
      else if(isTown&&i===mid&&j===mid)list.push(mk('fountain',bx+BLOCK/2,by+BLOCK/2));
      else if(sculpts.length)list.push(mk(sculpts.pop(),bx+BLOCK/2,by+BLOCK/2));
      else if(Math.random()<.5)list.push(mk('fountain',bx+BLOCK/2,by+BLOCK/2));
      for(let n=ri(6,10);n--;)place(list,'tree',x0,y0,x1,y1);
      for(let n=ri(4,7);n--;)place(list,'bush',x0,y0,x1,y1);
      {const mx=bx+BLOCK/2,my=by+BLOCK/2;for(const[dx,dy,yw]of[[0,46,Math.PI],[0,-46,0],[46,0,-HP],[-46,0,HP]])if(fits(list,mx+dx,my+dy,26,12))list.push(mk('bench',mx+dx,my+dy,{yaw:yw}));
        if(Math.random()<.5&&fits(list,mx+30,my+30,26,14))list.push(mk('cart',mx+30,my+30,{yaw:0}));}
      {const qx=Math.random()<.5?x0:x1-120,qy=Math.random()<.5?y0:y1-110;place(list,'swings',qx,qy,qx+120,qy+110);place(list,'slide',qx,qy,qx+120,qy+110);
        for(let n=ri(1,2);n--;)place(list,'picnic',qx,qy,qx+120,qy+110);for(let n=ri(1,3);n--;)place(list,'ball',qx,qy,qx+120,qy+110);}
      for(let n=ri(1,2);n--;)wander(list,'dog',x0,y0,x1,y1);
    }else if(type==='stadium'){
      list.push(mk('stadium',bx+BLOCK/2,by+BLOCK/2));
    }else if(type==='rows'){
      for(const ry of[y0+48,y0+178])for(let n=0;n<10;n++)list.push(mk('rowhouse',x0+14+n*27,ry));
      for(let n=ri(3,5);n--;)place(list,'tree',x0,y0,x1,y1);
      for(let n=ri(3,5);n--;)place(list,'flower',x0,y0,x1,y1);
      for(let n=ri(2,3);n--;)place(list,'bike',x0,y0,x1,y1);
      for(let n=ri(2,3);n--;)place(list,'trash',x0,y0,x1,y1);
      for(let n=ri(1,3);n--;)place(list,'ball',x0,y0,x1,y1);
      for(let n=ri(1,2);n--;)wander(list,'cat',x0,y0,x1,y1);
    }else if(type==='civic'){
      const cells=[[0,0],[1,0],[0,1],[1,1]].sort(()=>Math.random()-.5);
      {const[cx,cy]=cell(...cells[0]);list.push(mk('school',cx,cy));}
      {const[cx,cy]=cell(...cells[1]);list.push(mk('firestation',cx,cy));}
      {const[cx,cy]=cell(...cells[2]);if(Math.random()<.5)list.push(mk('apartment',cx,cy));}
      place(list,'swings',x0,y0,x1,y1);place(list,'slide',x0,y0,x1,y1);
      for(let n=ri(2,4);n--;)place(list,'tree',x0,y0,x1,y1);
      for(let n=ri(2,3);n--;)place(list,'bike',x0,y0,x1,y1);
      for(let n=ri(2,4);n--;)place(list,'ball',x0,y0,x1,y1);
      for(let n=2;n--;)place(list,'picnic',x0,y0,x1,y1);
      for(let n=ri(1,2);n--;)wander(list,'dog',x0,y0,x1,y1);
    }else if(type==='fun'){
      const cells=[[0,0],[1,0],[0,1],[1,1]].sort(()=>Math.random()-.5);
      {const[cx,cy]=cell(...cells[0]);list.push(mk('ferris',cx,cy));}
      {const[cx,cy]=cell(...cells[1]);list.push(mk('carousel',cx,cy));}
      for(let n=ri(2,3);n--;)place(list,'cart',x0,y0,x1,y1);
      place(list,'swings',x0,y0,x1,y1);place(list,'slide',x0,y0,x1,y1);
      for(let n=2;n--;)place(list,'picnic',x0,y0,x1,y1);
      for(let n=3;n--;)place(list,'flower',x0,y0,x1,y1);
      for(let n=2;n--;)place(list,'trash',x0,y0,x1,y1);
      for(let n=ri(3,5);n--;)place(list,'ball',x0,y0,x1,y1);
      for(let n=ri(3,5);n--;)wander(list,'pigeon',x0,y0,x1,y1);
    }else if(type==='houses'){
      for(let ci=0;ci<2;ci++)for(let cj=0;cj<2;cj++){const[cx,cy]=cell(ci,cj);if(Math.random()<.22){list.push(mk('apartment',cx,cy));continue;}if(Math.random()<.2){for(let n=0;n<5;n++)list.push(mk('rowhouse',cx-54+n*27,cy));continue;}const h=mk('house',cx+rnd(-12,12),cy+rnd(-12,4));list.push(h);
        list.push(mk('mailbox',h.x+rnd(-20,20),h.y+h.d/2+16));}
      for(let n=ri(3,5);n--;)place(list,'tree',x0,y0,x1,y1);
      for(let n=ri(4,7);n--;)place(list,'bush',x0,y0,x1,y1);
      for(let n=ri(2,4);n--;)place(list,'ball',x0,y0,x1,y1);
      for(let n=ri(1,2);n--;)wander(list,'cat',x0,y0,x1,y1);
      if(Math.random()<.5)wander(list,'dog',x0,y0,x1,y1);
      for(let n=ri(2,4);n--;)place(list,'flower',x0,y0,x1,y1);
      if(Math.random()<.6)place(list,'bike',x0,y0,x1,y1);
    }else if(type==='shops'){
      for(let ci=0;ci<2;ci++)for(let cj=0;cj<2;cj++){const[cx,cy]=cell(ci,cj);
        const r=Math.random();if(r<.5)list.push(mk('shop',cx+rnd(-8,8),cy+rnd(-8,8)));else if(r<.72)list.push(mk('diner',cx+rnd(-8,8),cy+rnd(-8,8)));
        else if(r<.88)list.push(mk('gas',cx,cy));else list.push(mk('apartment',cx,cy));}
      for(let n=ri(1,3);n--;)place(list,'bush',x0,y0,x1,y1);
      for(let n=ri(3,6);n--;)wander(list,'pigeon',x0,y0,x1,y1);
      for(let n=ri(1,2);n--;)place(list,'bike',x0,y0,x1,y1);
      for(let n=ri(2,3);n--;)place(list,'flower',x0,y0,x1,y1);
      if(Math.random()<.4)place(list,'cart',x0,y0,x1,y1);
      place(list,'dumpster',x0,y0,x1,y1);
      if(Math.random()<.4)place(list,'phone',x0,y0,x1,y1);
      if(C.neon)for(let n=ri(2,3);n--;)place(list,'billboard',x0,y0,x1,y1);
    }else{
      const diag=Math.random()<.5;
      for(let ci=0;ci<2;ci++)for(let cj=0;cj<2;cj++){const[cx,cy]=cell(ci,cj);
        if((ci===cj)===diag){list.push(mk(superLeft-->0&&Math.random()<.6?'supertall':Math.random()<.5?'tower':'office',cx,cy));continue;}
        const r=Math.random();list.push(mk(r<.35?'office':r<.65?'apartment':'shop',cx,cy));}
      for(let n=ri(3,6);n--;)wander(list,'pigeon',x0,y0,x1,y1);
      for(let n=ri(1,2);n--;)place(list,'dumpster',x0,y0,x1,y1);
      if(Math.random()<.5)place(list,'phone',x0,y0,x1,y1);
      for(let n=2;n--;)place(list,'flower',x0,y0,x1,y1);
      if(C.neon)for(let n=ri(2,4);n--;)place(list,'billboard',x0,y0,x1,y1);
    }
    for(const[cx,cy]of[[bx+7,by+7],[bx+BLOCK-7,by+7],[bx+7,by+BLOCK-7],[bx+BLOCK-7,by+BLOCK-7]])
      if(Math.random()<.35&&fits(list,cx,cy,9,9))list.push(mk('sign',cx,cy));
    // people strolling the sidewalks (and the park paths)
    for(let n=ri(3,6);n--;){const side=ri(0,3),a=bx+10,b=bx+BLOCK-10,c=by+10,d=by+BLOCK-10;
      const wb=side===0?[a,by+2,b,by+12]:side===1?[a,by+BLOCK-12,b,by+BLOCK-2]:side===2?[bx+2,c,bx+12,d]:[bx+BLOCK-12,c,bx+BLOCK-2,d];
      mk('person',rnd(wb[0],wb[2]),rnd(wb[1],wb[3]),{wb,moveT:rnd(0,1)});}
    if(type==='park'||type==='fun'||type==='civic')for(let n=ri(2,4);n--;)wander(list,'person',x0,y0,x1,y1);
    const edges=[[bx,by+7,1,0],[bx,by+BLOCK-7,1,0],[bx+7,by,0,1],[bx+BLOCK-7,by,0,1]];
    for(const[ex,ey,ux,uy]of edges)for(let s=24;s<BLOCK-20;s+=34){
      if(Math.random()<.3){const k=pick(['lamp','lamp','lamp','hydrant','trash','mailbox','flower',...(C.extra||[])]);
        const x=ex+ux*s,y=ey+uy*s;if(fits(list,x,y,T[k].w,T[k].d))list.push(mk(k,x,y));}}
  }
  {const cand=blocks.filter(b=>['downtown','shops','houses','rows'].includes(b.type)).sort(()=>Math.random()-.5).slice(0,9);
    for(const b of cand){const cx=b.x+BLOCK/2,cy=b.y+BLOCK/2;if(cand.indexOf(b)<4){objs=objs.filter(o=>o.moving||Math.abs(o.x-cx)>BLOCK/2-4||Math.abs(o.y-cy)>BLOCK/2-4);const v=ri(0,5);
        const st=pick(['S_office','S_glass','S_apt','S_slab','S_step']),S=T[st],nx=Math.max(1,Math.floor(300/(S.w+16))),ny=Math.max(1,Math.floor(300/(S.d+16)));
        for(let a=0;a<nx;a++)for(let c2=0;c2<ny;c2++)putStack(st,cx+(a-(nx-1)/2)*(S.w+16),cy+(c2-(ny-1)/2)*(S.d+16),0);b.type='plaza';continue;}
      const k=pick(['twin','condo','hospital','arena','mallblock','garage']);
      objs=objs.filter(o=>o.moving||Math.abs(o.x-cx)>BLOCK/2-4||Math.abs(o.y-cy)>BLOCK/2-4);const o=mk(k,cx,cy,{yaw:0});LOTS.push({k,x:cx,y:cy,yaw:0,o});b.type='plaza';}}
  {const segs=[];for(let i=0;i<=N;i++){const c=ROAD/2+i*(BLOCK+ROAD);segs.push({x1:0,y1:c,x2:W,y2:c,w:ROAD},{x1:c,y1:0,x2:c,y2:W,w:ROAD});}
    setGraph(buildGraph(segs));spawnTraffic(Math.round(RG.total/480));}
  // planted medians down the middle of a few boulevards
  const blvd=[...Array(N-1).keys()].map(i=>i+1).sort(()=>Math.random()-.5);
  for(const[ri_,vert]of[[blvd[0],false],[blvd[1],false],[blvd[2],true],[blvd[3],true]]){const c=ROAD/2+ri_*(BLOCK+ROAD);
    for(let k=0;k<N;k++){const s0=ROAD+k*(BLOCK+ROAD)+20;for(let m=0;m<4;m++){const p=s0+30+m*70;
      if(vert)mk('median',c,p,{vert:true,yaw:Math.PI/2});else mk('median',p,c);}}}
}

/* ================= road network: any-angle streets, cars that follow them ================= */
let RG={nodes:[],edges:[],gates:[],cum:[],total:0},CITYGEO=null,LOTS=[];
const EGC=160;let EG=new Map();
let _sd=1;function srand(s){_sd=s>>>0;}
function sr(){_sd=(_sd+0x6D2B79F5)>>>0;let t=_sd;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;}
const srr=(a,b)=>a+sr()*(b-a);
function projSeg(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy||1;let t=((px-ax)*dx+(py-ay)*dy)/L2;t=t<0?0:t>1?1:t;
  const x=ax+dx*t,y=ay+dy*t;return{t,x,y,d:Math.hypot(px-x,py-y)};}
function pip(x,y,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function inShape(x,y,s){
  if(s.r!==undefined){const d=Math.hypot(x-s.x,y-s.y);return d<=s.r&&d>=(s.r0||0);}
  if(s.rr){const c=Math.cos(s.yaw),sn=Math.sin(s.yaw),dx=x-s.x,dy=y-s.y;return Math.abs(dx*c-dy*sn)<=s.w/2+s.m&&Math.abs(dx*sn+dy*c)<=s.d/2+s.m;}
  return pip(x,y,s);}
function polyDist(x,y,P){let b=1e9;for(let i=0;i<P.length-1;i++){const q=projSeg(x,y,P[i][0],P[i][1],P[i+1][0],P[i+1][1]);if(q.d<b)b=q.d;}return b;}
function segInter(a,b){const d=(a.x2-a.x1)*(b.y2-b.y1)-(a.y2-a.y1)*(b.x2-b.x1);if(Math.abs(d)<1e-9)return null;
  const t=((b.x1-a.x1)*(b.y2-b.y1)-(b.y1-a.y1)*(b.x2-b.x1))/d,u=((b.x1-a.x1)*(a.y2-a.y1)-(b.y1-a.y1)*(a.x2-a.x1))/d;
  if(t<-1e-4||t>1+1e-4||u<-1e-4||u>1+1e-4)return null;return[t,u];}

function buildGraph(S){
  S=S.filter(s=>Math.hypot(s.x2-s.x1,s.y2-s.y1)>2);
  const CS=120,grid=new Map(),cells=s=>{const r=[],x0=Math.floor((Math.min(s.x1,s.x2)-16)/CS),x1=Math.floor((Math.max(s.x1,s.x2)+16)/CS),
    y0=Math.floor((Math.min(s.y1,s.y2)-16)/CS),y1=Math.floor((Math.max(s.y1,s.y2)+16)/CS);for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++)r.push(i*4096+j);return r;};
  S.forEach((s,i)=>{s.ts=[0,1];for(const k of cells(s)){let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(i);}});
  const near=(x,y)=>grid.get(Math.floor(x/CS)*4096+Math.floor(y/CS))||[];
  // dangling ends snap onto a road that's just short of them (T-junctions)
  for(const s of S)for(const end of[0,1]){const px=end?s.x2:s.x1,py=end?s.y2:s.y1;let joined=false,best=s.bl&&!s.bridge?150:14,bx=0,by=0;   // a bridge's landing reaches further for a street
    let ed=CITYGEO?28:0,ex=0,ey=0;
    const cand=best>14?[...new Set([-1,0,1].flatMap(i=>[-1,0,1].flatMap(j=>near(px+i*CS,py+j*CS))))]:near(px,py);
    for(const i of cand){const o=S[i];if(o===s)continue;
      if(Math.hypot(o.x1-px,o.y1-py)<2||Math.hypot(o.x2-px,o.y2-py)<2){joined=true;break;}
      for(const[qx,qy]of[[o.x1,o.y1],[o.x2,o.y2]]){const d=Math.hypot(qx-px,qy-py);if(d<ed){ed=d;ex=qx;ey=qy;}}
      const q=projSeg(px,py,o.x1,o.y1,o.x2,o.y2),sc=q.d-Math.max(0,(o.w||0)/2+SW+20-14);if(sc<best){best=sc;bx=q.x;by=q.y;}}
    if(!joined&&ed>0&&ed<28){if(end){s.x2=ex;s.y2=ey;}else{s.x1=ex;s.y1=ey;}continue;}
    if(!joined&&best<14){if(end){s.x2=bx;s.y2=by;}else{s.x1=bx;s.y1=by;}}}
  const seen=new Set();
  for(const l of grid.values())for(let a=0;a<l.length;a++)for(let b=a+1;b<l.length;b++){const i=l[a],j=l[b],k=i<j?i*65536+j:j*65536+i;
    if(seen.has(k))continue;seen.add(k);const r=segInter(S[i],S[j]);if(r){S[i].ts.push(r[0]);S[j].ts.push(r[1]);}}
  const nodes=[],nh=new Map();
  const nodeAt=(x,y)=>{const ci=Math.floor(x/8),cj=Math.floor(y/8);
    for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){const l=nh.get((ci+di)*8192+cj+dj);if(l)for(const n of l){const N=nodes[n];if(Math.abs(N.x-x)<5&&Math.abs(N.y-y)<5)return n;}}
    const id=nodes.length;nodes.push({x,y,e:[]});const k=ci*8192+cj;let l=nh.get(k);if(!l)nh.set(k,l=[]);l.push(id);return id;};
  let edges=[];const ek=new Map();
  for(const s of S){const ts=[...new Set(s.ts.map(t=>Math.round(clamp(t,0,1)*1e4)/1e4))].sort((a,b)=>a-b);let prev=-1;
    for(const t of ts){const n=nodeAt(s.x1+(s.x2-s.x1)*t,s.y1+(s.y2-s.y1)*t);
      if(prev>=0&&n!==prev){const a=Math.min(n,prev),b=Math.max(n,prev),k=a*1e6+b;
        if(!ek.has(k)){ek.set(k,edges.length);edges.push({a,b,w:s.w,blvd:!!s.blvd,bridge:!!s.bridge});}
        else{const E=edges[ek.get(k)];E.w=Math.max(E.w,s.w);E.blvd=E.blvd||!!s.blvd;}}
      prev=n;}}
  const gate=n=>{const N=nodes[n];return N.x<10||N.y<10||N.x>W-10||N.y>W-10;};
  const link=()=>{for(const N of nodes)N.e=[];edges.forEach((E,i)=>{const A=nodes[E.a],B=nodes[E.b];E.len=Math.hypot(B.x-A.x,B.y-A.y)||1;
    E.ux=(B.x-A.x)/E.len;E.uy=(B.y-A.y)/E.len;A.e.push(i);B.e.push(i);});};
  link();
  if(CITYGEO)for(let pass=0;pass<24;pass++){let cut=false;
    edges=edges.filter(E=>{if(!E.bridge)return true;const A=nodes[E.a],B=nodes[E.b];
      const wetEnd=N=>{if(N.e.length>=2)return false;for(let i=0;i<8;i++){const a=i/8*TAU;if(isLand(N.x+Math.cos(a)*14,N.y+Math.sin(a)*14))return false;}return true;};
      if(wetEnd(A)||wetEnd(B)){cut=true;return false;}
      const mx=(A.x+B.x)/2,my=(A.y+B.y)/2,o=E.w/2+18;
      if(E.len>12){let rv=null,bd=170;for(const R of(CITYGEO.rivers||[]).concat(CITYGEO.flow||[]))for(let i=0;i<R.pts.length-1;i++){const q=projSeg(mx,my,R.pts[i][0],R.pts[i][1],R.pts[i+1][0],R.pts[i+1][1]);
          if(q.d<bd){bd=q.d;const dx=R.pts[i+1][0]-R.pts[i][0],dy=R.pts[i+1][1]-R.pts[i][1],l=Math.hypot(dx,dy)||1;rv=[dx/l,dy/l];}}
        if(rv){if(Math.abs(rv[0]*E.ux+rv[1]*E.uy)>.8){cut=true;return false;}}   // runs along the river rather than across it
        else if(isLand(mx-E.uy*o,my+E.ux*o)!==isLand(mx+E.uy*o,my-E.ux*o)){cut=true;return false;}}
      return true;});link();if(!cut)break;}
  if(CITYGEO){const bn=new Set();for(const E of edges)if(E.bridge){bn.add(E.a);bn.add(E.b);}
    const ne=[],mkN=(x,y)=>{nodes.push({x,y,e:[]});return nodes.length-1;};
    for(const E of edges){if(E.bridge){ne.push(E);continue;}
      const A=nodes[E.a],B=nodes[E.b],r=E.w/2+SW+2,hw=E.w/2,step=4,n=Math.max(1,Math.ceil(E.len/step)),wet=[];let any=false;
      for(let k=0;k<=n;k++){const t=Math.min(E.len,k*step),x=A.x+E.ux*t,y=A.y+E.uy*t;let w=false;
        const nearBridge=(bn.has(E.a)&&t<r+14)||(bn.has(E.b)&&E.len-t<r+14);
        if(!nearBridge)for(const q of[-hw,0,hw])if(!isLand(x-E.uy*q,y+E.ux*q)){w=true;break;}
        wet.push(w);if(w)any=true;}
      if(!any){ne.push(E);continue;}
      for(let k=0;k<=n;){if(wet[k]){k++;continue;}let j=k;while(j<n&&!wet[j+1])j++;
        let t0=k*step,t1=Math.min(E.len,j*step);if(k>0)t0+=r;if(j<n)t1-=r;
        if(t1-t0>16){const a=k===0?E.a:mkN(A.x+E.ux*t0,A.y+E.uy*t0),b=j===n?E.b:mkN(A.x+E.ux*t1,A.y+E.uy*t1);ne.push({a,b,w:E.w,blvd:E.blvd,bridge:false});}
        k=j+1;}}
    edges=ne;link();
    // a dead end must not put its round cap in the water: pull it back along its street
    for(const N of nodes){if(N.e.length!==1)continue;const E=edges[N.e[0]],o=nodes[E.a]===N?nodes[E.b]:nodes[E.a],r=E.w/2+SW+2;
      const wetCap=()=>{for(let i=0;i<12;i++){const a=i/12*TAU;if(!isLand(N.x+Math.cos(a)*r,N.y+Math.sin(a)*r))return true;}return false;};
      let d=Math.hypot(o.x-N.x,o.y-N.y);while(wetCap()&&d>20){const ux=(o.x-N.x)/d,uy=(o.y-N.y)/d;N.x+=ux*4;N.y+=uy*4;d-=4;}}
    link();}
  // trim short dead-end spurs: measure the whole dangling stretch (through bends), not one little edge at a time
  for(let pass=0;pass<4;pass++){const kill=new Set();
    nodes.forEach((N,n)=>{if(N.e.length!==1||gate(n))return;let cur=n,ei=N.e[0],L=0;const path=[];
      while(true){const E=edges[ei];path.push(ei);L+=E.len;const nx=E.a===cur?E.b:E.a,M=nodes[nx];if(M.e.length!==2){if(M.e.length===1&&!gate(nx))L=1e9;break;}
        cur=nx;ei=M.e[0]===ei?M.e[1]:M.e[0];if(path.length>400)break;}
      const lim=CITYGEO?130:45;if(L<lim&&(CITYGEO||nodes[edges[path[path.length-1]].a].e.length>=3||nodes[edges[path[path.length-1]].b].e.length>=3))for(const i of path)kill.add(i);});
    if(!kill.size)break;edges=edges.filter((E,i)=>!kill.has(i));link();}
  // drop tiny islands of road
  const comp=new Int32Array(nodes.length).fill(-1),clen=[];let c=0;
  for(let s=0;s<nodes.length;s++){if(comp[s]>=0||!nodes[s].e.length)continue;let L=0;const st=[s];comp[s]=c;
    while(st.length){const n=st.pop();for(const i of nodes[n].e){const E=edges[i];L+=E.len/2;const o=E.a===n?E.b:E.a;if(comp[o]<0){comp[o]=c;st.push(o);}}}clen.push(L);c++;}
  edges=edges.filter(E=>clen[comp[E.a]]>=220);
  // compact
  const map=new Int32Array(nodes.length).fill(-1),nn=[];
  for(const E of edges)for(const k of['a','b']){if(map[E[k]]<0){map[E[k]]=nn.length;nn.push({x:nodes[E[k]].x,y:nodes[E[k]].y,e:[]});}E[k]=map[E[k]];}
  const G={nodes:nn,edges,gates:[],cum:[],total:0};
  edges.forEach((E,i)=>{const A=nn[E.a],B=nn[E.b];E.len=Math.hypot(B.x-A.x,B.y-A.y)||1;E.ux=(B.x-A.x)/E.len;E.uy=(B.y-A.y)/E.len;A.e.push(i);B.e.push(i);
    if(!E.bridge)G.total+=E.len;G.cum.push(G.total);});
  nn.forEach((N,i)=>{if(N.e.length===1&&(N.x<10||N.y<10||N.x>W-10||N.y>W-10))G.gates.push(i);});
  return G;}
function setGraph(G){RG=G;EG=new Map();
  RG.edges.forEach((E,i)=>{const A=RG.nodes[E.a],B=RG.nodes[E.b],pad=E.w/2+60;
    for(let x=Math.floor((Math.min(A.x,B.x)-pad)/EGC);x<=Math.floor((Math.max(A.x,B.x)+pad)/EGC);x++)
      for(let y=Math.floor((Math.min(A.y,B.y)-pad)/EGC);y<=Math.floor((Math.max(A.y,B.y)+pad)/EGC);y++){const k=x*4096+y;let l=EG.get(k);if(!l)EG.set(k,l=[]);l.push(i);}});}
function nearEdge(x,y){const l=EG.get(Math.floor(x/EGC)*4096+Math.floor(y/EGC));if(!l)return null;let best=null,bd=1e9;
  for(const i of l){const E=RG.edges[i],A=RG.nodes[E.a],B=RG.nodes[E.b],q=projSeg(x,y,A.x,A.y,B.x,B.y),d=q.d-E.w/2;
    if(d<bd){bd=d;best={e:i,d,t:q.t*E.len,x:q.x,y:q.y};}}return best;}
function roadDist(x,y){const n=nearEdge(x,y);return n?n.d:999;}
function randEdge(){if(!RG.total)return -1;const r=Math.random()*RG.total;let lo=0,hi=RG.cum.length-1;
  while(lo<hi){const m=(lo+hi)>>1;if(RG.cum[m]<r)lo=m+1;else hi=m;}return lo;}
function randRoadPt(){for(let k=0;k<20;k++){const i=randEdge();if(i<0)return null;const E=RG.edges[i];if(E.bridge||E.len<30)continue;
  const A=RG.nodes[E.a],t=rnd(10,E.len-10),x=A.x+E.ux*t,y=A.y+E.uy*t;if(CITYGEO&&!isLand(x,y))continue;return[x,y];}return null;}
const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
const SW=14;   // sidewalk width
const lanesOf=E=>E.w>=88?2:1;
function laneOff(E,lane){const med=E.blvd?8:0,n=lanesOf(E),lw=(E.w/2-med)/n;return(med+lw*(Math.min(lane||0,n-1)+.5))*(city.left?-1:1);}
function carPose(o,dt){const r=o.road,E=RG.edges[r.e],A=RG.nodes[E.a],s=r.dir>0?r.t:E.len-r.t,hx=E.ux*r.dir,hy=E.uy*r.dir,off=laneOff(E,r.lane);
  const x=A.x+E.ux*s-hy*off,y=A.y+E.uy*s+hx*off;
  if(o.bx){const f=Math.exp(-dt*7);o.bx*=f;o.by*=f;if(Math.abs(o.bx)+Math.abs(o.by)<.3)o.bx=o.by=0;}
  o.x=x+(o.bx||0);o.y=y+(o.by||0);o.vx=hx*(r.v??r.sp);o.vy=hy*(r.v??r.sp);
  const ty=Math.atan2(-hy,hx);if(o.cy===undefined)o.cy=ty;else if(dt){const d=wrapA(ty-o.cy)*Math.min(1,dt*7);o.cy+=d;o.lean=(o.lean||0)+(clamp(-d/dt*.03*(r.v??r.sp)/60,-.06,.06)-(o.lean||0))*Math.min(1,dt*6);}}
// cars slow down behind the car ahead instead of driving through it, and speed up smoothly
function trafficFollow(dt){const L=new Map();for(const o of objs){if(!o.moving||!o.road)continue;const r=o.road,k=r.e*8+(r.dir>0?0:4)+(r.lane||0);let l=L.get(k);if(!l)L.set(k,l=[]);l.push(o);}
  for(const l of L.values()){if(l.length>1)l.sort((a,b)=>a.road.t-b.road.t);for(let i=0;i<l.length;i++){const r=l[i].road;let tg=r.sp;
    if(i<l.length-1){const f=l[i+1],gap=f.road.t-r.t-(l[i].t.w+f.t.w)/2;if(gap<44)tg=Math.min(tg,Math.max(0,(f.road.v??f.road.sp)*(gap-8)/36));}
    if(r.v===undefined)r.v=r.sp;r.v+=clamp(tg-r.v,-140*dt,38*dt);}}}
function drive(o,dt){const r=o.road;let E=RG.edges[r.e];r.t+=(r.v??r.sp)*dt;let guard=0;
  if(r.t>=E.len){const ox=o.x,oy=o.y;
    while(r.t>=E.len&&guard++<8){r.t-=E.len;const nid=r.dir>0?E.b:E.a,N=RG.nodes[nid];
      const opts=N.e.filter(i=>i!==r.e);
      if(!opts.length){
        if(RG.gates.length>1&&RG.gates.includes(nid)){const gn=pick(RG.gates),ge=RG.nodes[gn].e[0],GE=RG.edges[ge];r.e=ge;r.dir=GE.a===gn?1:-1;r.t=0;E=GE;o.bx=o.by=0;o.cy=undefined;carPose(o,0);return;}
        r.dir=-r.dir;continue;}
      const hx=E.ux*r.dir,hy=E.uy*r.dir;let tot=0;const ws=opts.map(i=>{const F=RG.edges[i],sg=F.a===nid?1:-1,d=hx*F.ux*sg+hy*F.uy*sg,w=d>.7?4:d>-.3?1.3:.25;tot+=w;return w;});
      let q=Math.random()*tot,pi=0;while(pi<opts.length-1&&(q-=ws[pi])>0)pi++;
      r.e=opts[pi];E=RG.edges[r.e];r.dir=E.a===nid?1:-1;}
    carPose(o,0);o.bx=(o.bx||0)+ox-o.x;o.by=(o.by||0)+oy-o.y;if(Math.hypot(o.bx,o.by)>60)o.bx=o.by=0;}
  carPose(o,dt);}
function resumeRoad(o){const ne=nearEdge(o.x,o.y);if(!ne||ne.d>0)return false;const E=RG.edges[ne.e],A=RG.nodes[E.a];
  for(let lane=0;lane<lanesOf(E);lane++)for(const dir of[1,-1]){const off=laneOff(E,lane);const hx=E.ux*dir,hy=E.uy*dir,px=A.x+E.ux*ne.t-hy*off,py=A.y+E.uy*ne.t+hx*off;
    if(Math.hypot(px-o.x,py-o.y)<12&&Math.abs(wrapA(o.yaw-Math.atan2(-hy,hx)))<.35){
      o.road={e:ne.e,dir,lane,t:dir>0?ne.t:E.len-ne.t,sp:o.road?o.road.sp:rnd(45,85)};o.cy=o.yaw;o.bx=o.x-px;o.by=o.y-py;carPose(o,1/60);return true;}}
  return false;}
function walk(o,dt){const w=o.walk,E=RG.edges[w.e];if(!E){o.walk=null;return;}w.t+=w.sp*dt;
  if(w.t>w.t1){w.t=w.t1;w.sp=-Math.abs(w.sp);}if(w.t<w.t0){w.t=w.t0;w.sp=Math.abs(w.sp);}
  const A=RG.nodes[E.a],off=E.w/2+SW*.62;o.x=A.x+E.ux*w.t-E.uy*off*w.s;o.y=A.y+E.uy*w.t+E.ux*off*w.s;o.vx=E.ux*w.sp;o.vy=E.uy*w.sp;}
function carKind(){const C=city;return Math.random()<.1?(C.bus||'bus'):pick(C.cars||['car','car','car','car','car','car','icecream','garbage','fire']);}
function spawnTraffic(n){const cars=[];
  for(let k=0;k<n*3&&cars.length<n;k++){const i=randEdge();if(i<0)return;const E=RG.edges[i];if(E.len<30)continue;
    const dir=Math.random()<.5?1:-1,t=rnd(0,E.len),o={e:i,dir,t,lane:ri(0,1),sp:rnd(45,85)};
    const A=RG.nodes[E.a],s=dir>0?t:E.len-t,x=A.x+E.ux*s,y=A.y+E.uy*s;
    if(cars.some(c=>Math.abs(c[0]-x)<30&&Math.abs(c[1]-y)<30))continue;cars.push([x,y]);
    const ob=mk(carKind(),x,y,{moving:true,road:o});carPose(ob,0);}}

/* ================= natural cities ================= */
const MR=8;let MN=W/MR,MASK=new Uint8Array(MN*MN);
function buildMask(G){MASK=new Uint8Array(MN*MN);const wd=G.ward,wb=[1e9,1e9,-1e9,-1e9];if(wd)for(const p of wd.poly){wb[0]=Math.min(wb[0],p[0]);wb[1]=Math.min(wb[1],p[1]);wb[2]=Math.max(wb[2],p[0]);wb[3]=Math.max(wb[3],p[1]);}
  const rb=G.rivers.map(r=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of r.pts){x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);}return[x0-r.w,y0-r.w,x1+r.w,y1+r.w];});
  for(let j=0;j<MN;j++)for(let i=0;i<MN;i++){const x=(i+.5)*MR,y=(j+.5)*MR;let v=0;
    for(const s of G.land)if(inShape(x,y,s)){v=1;break;}
    if(v)for(const s of G.lakes)if(inShape(x,y,s)){v=0;break;}
    if(v)for(let r=0;r<G.rivers.length;r++){const b=rb[r];if(x<b[0]||y<b[1]||x>b[2]||y>b[3])continue;if(polyDist(x,y,G.rivers[r].pts)<G.rivers[r].w/2){v=2;break;}}
    if(v===1)for(const s of G.parks)if(inShape(x,y,s)){v=5;break;}
    if(wd){if(x<wb[0]||y<wb[1]||x>wb[2]||y>wb[3]||!pip(x,y,wd.poly))v=3;else if(v&&wd.wet&&wd.wet(x,y))v=0;}
    MASK[j*MN+i]=v;}}
const maskAt=(x,y)=>MASK[clamp(Math.floor(y/MR),0,MN-1)*MN+clamp(Math.floor(x/MR),0,MN-1)];
const isLand=(x,y)=>(maskAt(x,y)&3)===1, isPark=(x,y)=>maskAt(x,y)===5;
// drop stretches of street that run right alongside a wider (or earlier) street from another layout: no doubled-up roads
function dedupeSegs(S){S=S.slice().sort((a,b)=>b.w-a.w);const CS=100,grid=new Map(),out=[];
  const near=(x,y)=>{const r=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=grid.get((Math.floor(x/CS)+i)*4096+Math.floor(y/CS)+j);if(l)r.push(...l);}return r;};
  const add=s=>{const L=Math.hypot(s.x2-s.x1,s.y2-s.y1);for(let t=0;t<=L;t+=CS/2){const f=Math.min(1,t/L),k=Math.floor((s.x1+(s.x2-s.x1)*f)/CS)*4096+Math.floor((s.y1+(s.y2-s.y1)*f)/CS);let l=grid.get(k);if(!l)grid.set(k,l=[]);if(!l.includes(s))l.push(s);}out.push(s);};
  for(const s of S){if(s.bridge||s.bl){add(s);continue;}const L=Math.hypot(s.x2-s.x1,s.y2-s.y1),ux=(s.x2-s.x1)/L,uy=(s.y2-s.y1)/L,n=Math.max(2,Math.ceil(L/6));let run=null;
    const push=()=>{if(run&&(run.b-run.a)*L>=14)add({...s,x1:s.x1+(s.x2-s.x1)*run.a,y1:s.y1+(s.y2-s.y1)*run.a,x2:s.x1+(s.x2-s.x1)*run.b,y2:s.y1+(s.y2-s.y1)*run.b});run=null;};
    for(let k=0;k<=n;k++){const t=k/n,x=s.x1+(s.x2-s.x1)*t,y=s.y1+(s.y2-s.y1)*t;let bad=false;
      for(const o of near(x,y)){if(o.sid===s.sid)continue;const ol=Math.hypot(o.x2-o.x1,o.y2-o.y1),d=Math.abs((o.x2-o.x1)*ux+(o.y2-o.y1)*uy)/ol;if(d<.88)continue;
        if(projSeg(x,y,o.x1,o.y1,o.x2,o.y2).d<(o.w+s.w)/2+36){bad=true;break;}}
      if(!bad){if(!run)run={a:t,b:t};run.b=t;}else push();}
    push();}
  return out;}
function clipSegs(G){const out=[];
  for(const s of G.segs){const L=Math.hypot(s.x2-s.x1,s.y2-s.y1);if(L<1)continue;const n=Math.max(2,Math.ceil(L/6));let run=null;
    const push=()=>{if(run&&run.wet&&!s.bridge&&(run.b-run.a)*L>(G.maxWet||140))run=null;if(run&&(run.b-run.a)*L>=(run.c?1:14))out.push({x1:s.x1+(s.x2-s.x1)*run.a,y1:s.y1+(s.y2-s.y1)*run.a,x2:s.x1+(s.x2-s.x1)*run.b,y2:s.y1+(s.y2-s.y1)*run.b,w:s.w,blvd:s.blvd,bridge:run.wet,bl:!!s.bridge,sid:s.sid});run=null;};
    for(let k=0;k<=n;k++){const t=k/n,x=s.x1+(s.x2-s.x1)*t,y=s.y1+(s.y2-s.y1)*t;
      let ok=x>-1&&y>-1&&x<W+1&&y<W+1,wet=false;
      if(ok&&s.clip&&!s.clip(x,y))ok=false;
      if(ok&&!s.free)for(const c of G.noroad)if(inShape(x,y,c)){ok=false;break;}
      if(ok){const m=maskAt(x,y);if((m&3)!==1){wet=true;if(!(s.bridge||(m===2&&!G.bridgesOnly)))ok=false;}}
      if(ok){let c=false;if(run&&run.wet!==wet){run.b=t;run.c=true;push();c=true;}if(!run)run={a:t,b:t,wet,c};run.b=t;}else push();}
    push();}
  return out;}
// occupancy raster so buildings, trees and benches never overlap
const OR=4;let ON=W/OR,OCC=new Uint8Array(ON*ON);
function rectCells(x,y,w,d,yaw,fn){const c=Math.cos(yaw),s=Math.sin(yaw),ex=(Math.abs(c)*w+Math.abs(s)*d)/2,ey=(Math.abs(s)*w+Math.abs(c)*d)/2;
  const i0=Math.max(0,Math.floor((x-ex)/OR)),i1=Math.min(ON-1,Math.floor((x+ex)/OR)),j0=Math.max(0,Math.floor((y-ey)/OR)),j1=Math.min(ON-1,Math.floor((y+ey)/OR));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=(i+.5)*OR-x,dy=(j+.5)*OR-y;
    if(Math.abs(dx*c-dy*s)<=w/2&&Math.abs(dx*s+dy*c)<=d/2&&fn(j*ON+i)===false)return false;}return true;}
const occFree=(x,y,w,d,yaw)=>rectCells(x,y,w,d,yaw,k=>!OCC[k]);
const occMark=(x,y,w,d,yaw)=>rectCells(x,y,w,d,yaw,k=>{OCC[k]=1;});
function footOK(x,y,w,d,yaw,park,rd){const c=Math.cos(yaw),s=Math.sin(yaw),na=Math.max(1,Math.ceil(w/24)),nb=Math.max(1,Math.ceil(d/24));
  for(let a=0;a<=na;a++)for(let b=0;b<=nb;b++){const u=(a/na-.5)*w,v=(b/nb-.5)*d,px=x+u*c+v*s,py=y-u*s+v*c;
    if(px<4||py<4||px>W-4||py>W-4)return false;const m=maskAt(px,py);if((m&3)!==1||(!park&&m===5))return false;if(roadDist(px,py)<rd)return false;}
  return occFree(x,y,w-1,d-1,yaw);}
function aabb(o){const c=Math.abs(Math.cos(o.yaw)),s=Math.abs(Math.sin(o.yaw));o.w=c*o.t.w+s*o.t.d;o.d=s*o.t.w+c*o.t.d;return o;}
function wpick(l){let t=0;for(const e of l)t+=e[1];let q=Math.random()*t;for(const e of l)if((q-=e[1])<=0)return e[0];return l[0][0];}
const ROWT=new Set(['brownstone','terrace','dcrow','rowhouse','pencil','tenement']);
const PARKST={zone:'park',dens:.55,fill:[['tree',6],['bush',3],['flower',1.2],['person',.8],['fountain',.05]]};
const STREETK=['lamp','lamp','lamp','hydrant','trash','sign','bench','bike','flower','cone'];
function endMargin(nid,ei){const N=RG.nodes[nid];if(N.e.length<2)return 4;
  if(N.e.length===2){const E=RG.edges[ei],F=RG.edges[N.e[0]===ei?N.e[1]:N.e[0]],se=E.a===nid?1:-1,sf=F.a===nid?1:-1,d=(E.ux*F.ux+E.uy*F.uy)*se*sf;return d<-.93?0:F.w/2+4;}let m=0;for(const i of N.e)if(i!==ei)m=Math.max(m,RG.edges[i].w/2);return m+12;}
function placeLM(G,L){const[k,x0,y0,yaw0,op]=L,o=op||{},t=T[k];
  if(o.river){const R=G.rivers[o.river-1].pts;let b=1e9,bx=x0,by=y0,yaw=0;
    for(let i=0;i<R.length-1;i++){const q=projSeg(x0,y0,R[i][0],R[i][1],R[i+1][0],R[i+1][1]);if(q.d<b){b=q.d;bx=q.x;by=q.y;const dx=R[i+1][0]-R[i][0],dy=R[i+1][1]-R[i][1],l=Math.hypot(dx,dy);yaw=Math.atan2(-dx/l,-dy/l);}}
    return{k,x:bx,y:by,yaw,water:1};}
  if(o.water)return{k,x:x0,y:y0,yaw:yaw0,water:1};const big=o.big?1:0;
  const ok=(x,y)=>{const c=Math.cos(yaw0),s=Math.sin(yaw0);for(const a of[-.5,0,.5])for(const b of[-.5,0,.5]){const u=a*t.w,v=b*t.d,m=maskAt(x+u*c+v*s,y-u*s+v*c);if((m&3)!==1)return false;}return true;};
  for(let r=0;r<320;r+=10)for(let a=0;a<(r?Math.ceil(r/5):1);a++){const ang=a/(r?Math.ceil(r/5):1)*TAU,x=x0+Math.cos(ang)*r,y=y0+Math.sin(ang)*r;if(ok(x,y)&&(!big||[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]].every(([a,b])=>maskAt(x+a*t.w*Math.cos(yaw0)+b*t.d*Math.sin(yaw0),y-a*t.w*Math.sin(yaw0)+b*t.d*Math.cos(yaw0))===1)))return{k,x,y,yaw:yaw0,big};if(big)return null;}
  return null;}
function buildChains(){const C=[],E=RG.edges,N=RG.nodes,used=new Uint8Array(E.length);
  const straight=(nid,ei)=>{const n=N[nid];if(n.e.length!==2)return -1;const fi=n.e[0]===ei?n.e[1]:n.e[0],e=E[ei],f=E[fi],se=e.a===nid?1:-1,sf=f.a===nid?1:-1;
    return(e.ux*f.ux+e.uy*f.uy)*se*sf<-.8&&e.bridge===f.bridge&&!used[fi]?fi:-1;};
  for(let i=0;i<E.length;i++){if(used[i])continue;let nid=E[i].a,cur=i,g=0;
    while(g++<4000){const p=straight(nid,cur);if(p<0||p===i)break;const f=E[p];nid=f.a===nid?f.b:f.a;cur=p;}
    const pts=[[N[nid].x,N[nid].y]],es=[];const start=nid;
    while(cur>=0&&!used[cur]){used[cur]=1;es.push(cur);const e=E[cur];nid=e.a===nid?e.b:e.a;pts.push([N[nid].x,N[nid].y]);cur=straight(nid,cur);}
    const cum=plen(pts);C.push({pts,es,cum,len:cum[cum.length-1],w:Math.min(...es.map(j=>E[j].w)),bridge:E[es[0]].bridge,mA:endMargin(start,es[0]),mB:endMargin(nid,es[es.length-1])});}
  return C;}
let PTS_SCALE=1;const isBld=t=>t.h>26&&t.w>30&&!t.rr;

/* ================= context-aware placement: yards, shopfronts, back lots, parks, waterside ================= */
const INTERIOR_OK=new Set(['tree','bush','sakura','flower']);
const HOMEY=new Set(['bungalow','house','jhouse','victorian','threeflat','dcrow','rowhouse']);
const FRONTY=new Set(['shop','diner','pub','konbini','pencil','tkapt','office','tower','apartment','tenement','federal','nysetback','supertall','brownstone','terrace']);
const BACKY=new Set(['shop','diner','pub','konbini','apartment','tenement','tkapt','gas']);
function placeAt(k,x,y,yaw,extra){const t=T[k];if(!t)return null;if((maskAt(x,y)&3)!==1)return null;if(roadDist(x,y)<SW*.5+t.d/2)return null;
  if(!occFree(x,y,t.w+1,t.d+1,yaw))return null;occMark(x,y,t.w,t.d,yaw);
  const o=aabb(mk(k,x,y,Object.assign({yaw},WSPD[k]?{wb:[x-14,y-14,x+14,y+14],moveT:rnd(0,1)}:{},extra||{})));return o;}
function lotFrame(L){const t=T[L.k]||{w:30,d:30},f=[Math.sin(L.yaw),Math.cos(L.yaw)],s=[Math.cos(L.yaw),-Math.sin(L.yaw)];return{t,f,s};}
function parkGeom(P){let cx,cy,R;if(P.r!==undefined){cx=P.x;cy=P.y;R=P.r;}else{cx=0;cy=0;for(const q of P){cx+=q[0];cy+=q[1];}cx/=P.length;cy/=P.length;R=0;for(const q of P)R=Math.max(R,Math.hypot(q[0]-cx,q[1]-cy));}
  const inP=(x,y)=>maskAt(x,y)===5&&(P.r!==undefined?Math.hypot(x-cx,y-cy)<P.r-10:inShape(x,y,P));return{cx,cy,R,inP};}
// reserve a clear patch in each sizeable park for a playground, before trees go in
function reservePlay(G){G.play=[];for(const P of G.parks){if(P===G.cemetery)continue;const{cx,cy,R,inP}=parkGeom(P);if(R<70)continue;
  const n=R>420?2:1;let got=0;
  for(let t=0;t<80&&got<n;t++){const a=rnd(0,TAU),d=rnd(.15,.6)*R,px=cx+Math.cos(a)*d,py=cy+Math.sin(a)*d;
    if(![[0,0],[45,0],[-45,0],[0,33],[0,-33],[45,33],[-45,-33],[45,-33],[-45,33]].every(([dx,dy])=>inP(px+dx,py+dy)))continue;
    if(roadDist(px,py)<SW+50||!occFree(px,py,96,66,0))continue;if(G.play.some(q=>Math.hypot(q.x-px,q.y-py)<200))continue;
    occMark(px,py,96,66,0);G.play.push({P,x:px,y:py});got++;}}}
function contextPasses(G,city){
  const zoneAt=(x,y)=>(G.styles[G.district(x,y)]||{}).zone;
  for(const L of LOTS.slice()){if(L.grp)continue;const{t,f,s}=lotFrame(L),zn=zoneAt(L.x,L.y);
    const at=(df,ds)=>[L.x+f[0]*df+s[0]*ds,L.y+f[1]*df+s[1]*ds];
    // front yards of homes: a ball, a parked bike, a cat or dog, flowers by the walk
    if(HOMEY.has(L.k)&&Math.random()<.7){const n=1+(Math.random()<.4?1:0);for(let i=0;i<n;i++){const k=wpick([['flower',3],['ball',1.4],['bike',1.2],['cat',1],['dog',1]]);
        const[x,y]=at(t.d/2+rnd(4,9),rnd(-t.w/2+4,t.w/2-4));placeAt(k,x,y,k==='bike'?Math.atan2(f[0],f[1])+HP:rnd(0,TAU));}}
    // shopfronts/office entrances: bench, bike rack line, vending (Tokyo), food cart (NYC), pigeons downtown
    if(FRONTY.has(L.k)){const r=Math.random(),side=pick([-1,1]);
      if(city==='Tokyo'&&['konbini','pencil','tkapt','shop'].includes(L.k)&&r<.55){const[x,y]=at(t.d/2+3,side*(t.w/2-5));placeAt('vending',x,y,L.yaw);}
      else if((zn==='downtown'||zn==='shops')&&r<.35){const[x,y]=at(t.d/2+5,side*rnd(4,t.w/2-6));placeAt('bench',x,y,L.yaw);
        if(zn==='downtown'&&Math.random()<.5)for(let i=0;i<ri(2,4);i++){const[px,py]=at(t.d/2+rnd(6,12),side*rnd(0,t.w/2));placeAt('pigeon',px,py,rnd(0,TAU));}}
      else if(r<.55&&zn!=='downtown'){for(let i=0;i<ri(2,3);i++){const[x,y]=at(t.d/2+4,side*(t.w/2-4-i*5));placeAt('bike',x,y,L.yaw+HP);}}
      if(city==='New York'&&zn==='downtown'&&Math.random()<.18){const[x,y]=at(t.d/2+8,-side*6);placeAt('cart',x,y,L.yaw+HP);}}
    // service side: a dumpster behind shops, diners, apartments
    if(BACKY.has(L.k)&&Math.random()<.35){const[x,y]=at(-(t.d/2+10),rnd(-t.w/4,t.w/4));placeAt('dumpster',x,y,L.yaw);}}
  // parks: playground, benches + bins along the paths, a food cart where paths meet, picnic tables, ducks at the water
  for(const P of G.parks){if(P===G.cemetery)continue;let cx,cy,R,paths=[];
    if(P.r!==undefined){cx=P.x;cy=P.y;R=P.r;}else{cx=0;cy=0;for(const q of P){cx+=q[0];cy+=q[1];}cx/=P.length;cy/=P.length;R=0;for(const q of P)R=Math.max(R,Math.hypot(q[0]-cx,q[1]-cy));
      if(P.length>3)for(let k=0;k<P.length;k+=Math.max(1,Math.floor(P.length/4)))paths.push(crv([[cx,cy],[(cx+P[k][0])/2+20,(cy+P[k][1])/2-15],P[k]],6));}
    if(R<70)continue;const inP=(x,y)=>maskAt(x,y)===5&&(P.r!==undefined?Math.hypot(x-cx,y-cy)<P.r-10:inShape(x,y,P));
    // playground cluster (spot reserved before the park was planted)
    for(const S of (G.play||[]))if(S.P===P){const px=S.x,py=S.y;rectCells(px,py,96,66,0,k=>{OCC[k]=0;});
      placeAt('swings',px-22,py,0);placeAt('slide',px+20,py-4,0);placeAt('bench',px-8,py+24,Math.PI);placeAt('bench',px+14,py+24,Math.PI);placeAt('picnic',px+36,py+20,0);
      placeAt('trash',px+2,py+26,0);for(let i=0;i<2;i++)placeAt(pick(['ball','dog','person']),px+rnd(-30,30),py+rnd(-30,-16),rnd(0,TAU));}
    // along the footpaths
    for(const pth of paths){let acc=0;for(let i=1;i<pth.length;i++){const a=pth[i-1],b=pth[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;acc+=l;if(acc<64)continue;acc=0;
        const sd=pick([-1,1]),nx=-dy/l*sd,ny=dx/l*sd,x=b[0]+nx*12,y=b[1]+ny*12;if(!inP(x,y))continue;placeAt('bench',x,y,Math.atan2(-nx,-ny));if(Math.random()<.4)placeAt('trash',b[0]+nx*12+dx/l*9,b[1]+ny*12+dy/l*9,0);}}
    if(paths.length&&Math.random()<.65)placeAt('cart',cx+18,cy+10,rnd(0,TAU));
    for(let i=0;i<Math.round(R/90);i++){for(let t=0;t<12;t++){const a=rnd(0,TAU),d=rnd(.3,.85)*R,x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d;if(!inP(x,y))continue;if(placeAt('picnic',x,y,rnd(0,TAU))){placeAt('picnic',x+30,y+rnd(-6,6),rnd(0,TAU));break;}}}}
  // ducks only by the water (lakes, rivers, the shore)
  let nd=0;for(let t=0;t<3000&&nd<Math.round(W/90);t++){const x=rnd(60,W-60),y=rnd(60,W-60),m=maskAt(x,y);if(m!==5&&m!==1)continue;
    let wet=false;for(let a=0;a<8&&!wet;a++){const q=maskAt(x+Math.cos(a*.785)*16,y+Math.sin(a*.785)*16);wet=q===0||q===2;}if(!wet||roadDist(x,y)<SW+6)continue;
    for(let i=0;i<ri(2,3);i++)if(placeAt('duck',x+rnd(-6,6),y+rnd(-6,6),rnd(0,TAU),{v:i?1:0}))nd++;}}
/* respawn eaten small things where they stood (keeps the layout believable during the round) */
let SPOTS=[];
function recordSpots(){SPOTS=[];for(const o of objs){if(o.moving||o.walk||o.grp||o.st||isBld(o.t)||o.t.rr)continue;SPOTS.push({k:o.k,x:o.x,y:o.y,yaw:o.yaw,v:o.v,o});}}
function respawnSpot(){if(!SPOTS.length)return false;for(let i=0;i<10;i++){const S=pick(SPOTS);if(S.o&&!S.o.gone&&!S.o.eaten)continue;
    if(holes.some(h=>h.alive&&Math.hypot(h.x-S.x,h.y-S.y)<h.r+260))continue;if(!clearSpot(S.x,S.y,T[S.k].w,T[S.k].d))continue;
    S.o=spawnObj(S.k,S.x,S.y,Object.assign({yaw:S.yaw,v:S.v},WSPD[S.k]?{wb:[S.x-14,S.y-14,S.x+14,S.y+14],moveT:0}:{}));if(S.o)spawnedCount++;return true;}return false;}

function lmFits(G,x,y,w,d,yaw){const R=Math.hypot(w,d)/2,c=Math.cos(yaw),sn=Math.sin(yaw);
  for(const a of[-.5,0,.5])for(const b of[-.5,0,.5])if(maskAt(x+a*w*c+b*d*sn,y-a*w*sn+b*d*c)!==1)return false;
  for(const sg of G.segs){const pad=R+sg.w/2+SW+12;if(Math.min(sg.x1,sg.x2)>x+pad||Math.max(sg.x1,sg.x2)<x-pad||Math.min(sg.y1,sg.y2)>y+pad||Math.max(sg.y1,sg.y2)<y-pad)continue;
    if(projSeg(x,y,sg.x1,sg.y1,sg.x2,sg.y2).d>pad)continue;const L=Math.hypot(sg.x2-sg.x1,sg.y2-sg.y1),n=Math.max(1,Math.ceil(L/8)),sh={rr:1,x,y,w,d,yaw,m:sg.w/2+SW+4};
    for(let i=0;i<=n;i++){const t=i/n;if(inShape(sg.x1+(sg.x2-sg.x1)*t,sg.y1+(sg.y2-sg.y1)*t,sh))return false;}}
  return true;}
function genCity(){const T0=performance.now(),C=city,G=scalePlan(C.plan());CITYGEO=G;LOTS=[];blocks=[];const PF=G.prof={plan:performance.now()-T0};
  for(const k in G.styles){const st=G.styles[k];if(!st.fill)st.fill=[['tree',1]];
    if(st.front&&!st._stk){st._stk=1;const add=st.zone==='downtown'?[['S_glass',1.4],['S_office',1.4],['S_step',.6],['S_slab',.6]]:st.zone==='shops'?[['S_apt',1.2],['S_slab',.7],['S_office',.5]]:st.zone==='park'?[]:[['S_apt',.5]];
      const tf=st.front.reduce((a,e)=>a+e[1],0);st.front=st.front.concat(add.map(([a,w])=>[a,w*tf/10]));
      if(st.zone==='downtown'||st.zone==='shops')st.fill=st.fill.concat(add.map(([a,w])=>[a,w*.4]));}if(st.set)st.set=[st.set[0]*.4,st.set[1]*.45];if(st.gap)st.gap=[st.gap[0]*.35,st.gap[1]*.4];st.dens=Math.min(.85,(st.dens||.4)+.18);}
  G.styles.park=G.styles.park||PARKST;
  buildMask(G);PF.mask=performance.now()-T0;
  {const BIG=['twin','condo','hospital','arena','mallblock','garage'],want={core:['twin','condo','hospital','arena'],downtown:['twin','condo','hospital','arena']},pts=[];for(const L of G.landmarks)pts.push([L[1],L[2]]);let n=0;
    for(let tries=0;tries<4000&&n<(G.bigMax??28);tries++){const x=rnd(180,W-180),y=rnd(180,W-180);if(maskAt(x,y)!==1)continue;const dk=G.district(x,y),st=G.styles[dk];if(!st)continue;
      const z=st.zone,wgt=z==='downtown'?1:z==='shops'?.75:.45;if(Math.random()>wgt)continue;if(pts.some(p=>Math.hypot(p[0]-x,p[1]-y)<(G.ward?380:300)))continue;
      const k=Math.random()<(z==='downtown'?.66:z==='shops'?.55:.2)?'stkcluster':z==='downtown'?pick(want.core):z==='shops'?pick(['mallblock','hospital','garage','condo','arena']):pick(['mallblock','garage','condo']);
      // big pieces must sit inside a city block: never on top of a street (that used to chop the grid to bits)
      const yaw=G.yawAt?G.yawAt(x,y):0;let sz=0,ok=false;
      for(const S of(k==='stkcluster'?[250,210,170,136]:[0])){const w=S||T[k].w,d=S||T[k].d;if(lmFits(G,x,y,w,d,yaw)){sz=S;ok=true;break;}}
      if(!ok)continue;
      G.landmarks.push([k,x,y,yaw,{big:1,fit:1,sz}]);pts.push([x,y]);n++;}}
  G.lm=[];for(const L of G.landmarks){const r=placeLM(G,L);if(!r)continue;const op=L[4]||{};if(op.sz)r.sz=op.sz;G.lm.push(r);G.noroad.push({rr:1,x:r.x,y:r.y,w:r.sz||T[r.k].w,d:r.sz||T[r.k].d,yaw:r.yaw,m:r.water?14:op.fit?4:r.big?64:44});}
  setGraph(buildGraph(dedupeSegs(clipSegs(G))));PF.graph=performance.now()-T0;
  OCC=new Uint8Array(ON*ON);
  for(const L of G.lm){if(L.k==='stkcluster'){const c=Math.cos(L.yaw),s=Math.sin(L.yaw),v=ri(0,5);
      const dk=G.styles[G.district(L.x,L.y)],z=dk&&dk.zone,st=z==='downtown'?wpick([['S_office',3],['S_glass',4],['S_step',2],['S_slab',1.5],['S_apt',.8]]):z==='shops'?wpick([['S_apt',2],['S_slab',2],['S_office',2],['S_glass',1.5],['S_step',1.2]]):wpick([['S_apt',3],['S_slab',1]]),S=T[st];
      const gp=S.w>70?10:14,ZZ=(L.sz||250)+2,nx=Math.max(1,Math.floor(ZZ/(S.w+gp))),ny=Math.max(1,Math.floor(ZZ/(S.d+gp)));
      for(let a=0;a<nx;a++)for(let b=0;b<ny;b++){const u=(a-(nx-1)/2)*(S.w+gp),w=(b-(ny-1)/2)*(S.d+gp),x=L.x+u*c+w*s,y=L.y-u*s+w*c;putStack(st,x,y,L.yaw);}
      occMark(L.x,L.y,(L.sz||T[L.k].w)+16,(L.sz||T[L.k].d)+16,L.yaw);continue;}
    const lo=aabb(mk(L.k,L.x,L.y,{yaw:L.yaw}));if(L.big)LOTS.push({k:L.k,x:L.x,y:L.y,yaw:L.yaw,o:lo});occMark(L.x,L.y,T[L.k].w+16,T[L.k].d+16,L.yaw);}
  // buildings lined up along every street, facing it
  const CH=buildChains();
  for(const ch of CH){if(ch.bridge||ch.len<14)continue;
    for(const side of[-1,1]){let t=ch.mA,run=0,runK=null,runSB=0;
      while(t<ch.len-ch.mB-4){const q=ptAt(ch.pts,ch.cum,t),ux=q[2],uy=q[3],nx=-uy*side,ny=ux*side,yaw=Math.atan2(-nx,-ny),px=q[0],py=q[1],qx=px+nx*(ch.w/2+SW+20),qy=py+ny*(ch.w/2+SW+20);
        const st=G.styles[G.district(qx,qy)];if(!st||maskAt(qx,qy)!==1){t+=14;run=0;continue;}
        let done=false;
        for(let tries=0;tries<3&&!done;tries++){const k=run>0&&!tries?runK:wpick(st.front),tt=T[k];if(t+tt.w>ch.len-ch.mB+4)continue;
          const isRow=ROWT.has(k),sb=isRow&&run>0&&k===runK?runSB:rnd(st.set[0],st.set[1]),off=ch.w/2+SW+3+sb+tt.d/2,cx=px+ux*tt.w/2+nx*off,cy=py+uy*tt.w/2+ny*off;
          if(!footOK(cx,cy,tt.w,tt.d,yaw,false,SW+1))continue;
          if(STK[k]){putStack(k,cx,cy,yaw);occMark(cx,cy,tt.w,tt.d,yaw);done=true;}else{const o=aabb(mk(k,cx,cy,{yaw}));occMark(cx,cy,tt.w,tt.d,yaw);LOTS.push({k,x:cx,y:cy,yaw,o});done=true;}
          if(isRow){if(run>0&&k===runK)run--;else{run=ri(2,7);runK=k;runSB=sb;}t+=tt.w+.6;}else{run=0;t+=tt.w+rnd(st.gap[0],st.gap[1]);}}
        if(!done){t+=10;run=0;}}}}
  PF.lots=performance.now()-T0;
  // medians down the boulevards
  for(const E of RG.edges){if(!E.blvd||E.len<90)continue;const A=RG.nodes[E.a];
    for(let t=50;t<E.len-50;t+=72){const x=A.x+E.ux*t,y=A.y+E.uy*t;if(!isLand(x,y))continue;aabb(mk('median',x,y,{yaw:Math.atan2(-E.uy,E.ux)}));}}
  // sidewalks: lamps, hydrants, street trees, people walking
  for(const ch of CH){if(ch.bridge||ch.len<30)continue;const m0=ch.mA+2,m1=ch.len-ch.mB-2;if(m1-m0<12)continue;
    for(const side of[-1,1]){const off=ch.w/2+3.5;
      // street furniture in a tidy rhythm along the curb: lamps, street trees, a hydrant, a bin by the corner
      const put=(k,t,yawFace)=>{if(t<m0||t>m1)return;const q=ptAt(ch.pts,ch.cum,t),nx=-q[3]*side,ny=q[2]*side,x=q[0]+nx*off,y=q[1]+ny*off;if(maskAt(x,y)!==1)return;
        const fw=k==='tree'?9:T[k].w,fd=k==='tree'?9:T[k].d;if(!occFree(x,y,fw+2,fd+2,0))return;occMark(x,y,fw,fd,0);mk(k,x,y,yawFace?{yaw:Math.atan2(nx,ny)}:null);};
      const stS=G.styles[G.district(ch.pts[0][0],ch.pts[0][1])]||{},trees=(stS.tree||.2)>.18;
      for(let t=m0+(side>0?12:44);t<m1-4;t+=64){put('lamp',t);if(trees&&Math.random()<(stS.tree||.2)*1.8)put('tree',t+32);}
      if(m1-m0>140&&Math.random()<.55)put('hydrant',m0+rnd(20,m1-m0-20));
      if(Math.random()<.4)put('trash',side>0?m0+4:m1-4);
      if((stS.zone==='downtown'||stS.zone==='shops')&&Math.random()<.25)put('bench',m0+rnd(30,m1-m0-30),1);
      if(C.extra&&Math.random()<.3)put(pick(C.extra),m0+rnd(14,m1-m0-14),1);
      if(stS.zone==='downtown'&&Math.random()<.2)put('sign',m0+8,1);}
    const st0=G.styles[G.district(ch.pts[0][0],ch.pts[0][1])]||{ppl:1},np=Math.round((m1-m0)/100*st0.ppl*rnd(.5,1.5));
    for(let n=0;n<np;n++){const ei=pick(ch.es),E=RG.edges[ei];if(E.len<30)continue;const a0=endMargin(E.a,ei)+2,a1=E.len-endMargin(E.b,ei)-2;if(a1-a0<20)continue;
      const o=mk('person',0,0,{walk:{e:ei,s:pick([-1,1]),t:rnd(a0,a1),t0:a0,t1:a1,sp:rnd(9,18)*pick([-1,1])}});walk(o,0);}}
  // traffic lights at the big crossings, stop signs at the small ones
  RG.nodes.forEach((N,ni)=>{if(N.e.length<3)return;let mw=0,blv=false;for(const i of N.e){mw=Math.max(mw,RG.edges[i].w);blv=blv||RG.edges[i].blvd;}
    const major=mw>=88||blv;if(!major&&(city.left||Math.random()<.35))return;
    for(const i of N.e){const e=RG.edges[i];if(e.bridge)continue;const s=e.a===ni?1:-1;let m=0;for(const j of N.e)if(j!==i)m=Math.max(m,RG.edges[j].w/2);
      const d=m+SW+24;if(e.len<d+30)continue;const sg=city.left?s:-s,nx=-e.uy,ny=e.ux,q=sg*(e.w/2+5),x=N.x+e.ux*s*d+nx*q,y=N.y+e.uy*s*d+ny*q;
      if(maskAt(x,y)!==1&&maskAt(x,y)!==5||!occFree(x,y,8,8,0))continue;occMark(x,y,6,6,0);
      const fx=e.ux*s,fy=e.uy*s,yaw=Math.atan2(fx,fy);
      if(major){const ax=Math.cos(yaw),ay=-Math.sin(yaw),v=(ax*(-nx*sg)+ay*(-ny*sg))>0?0:1;mk('tlight',x,y,{yaw,v});}
      else mk('sign',x,y,{yaw});}});
  PF.street=performance.now()-T0;
  reservePlay(G);
  // between the streets: yards, plazas, parks, more buildings
  for(let y=11;y<W;y+=21)for(let x=11;x<W;x+=21){let px=x+rnd(-6,6),py=y+rnd(-6,6);const m=maskAt(px,py);if((m&3)!==1)continue;
    const park=m===5;if(park&&G.cemetery&&inShape(px,py,G.cemetery))continue;if(roadDist(px,py)<SW+3)continue;const st=park?G.styles.park:G.styles[G.district(px,py)];if(!st||Math.random()>(st.dens||.4))continue;
    const k=wpick(st.fill),t=T[k],bld=!park&&t.h>26&&t.w>30;if(!STK[k]&&!bld&&!INTERIOR_OK.has(k)&&!(park&&k==='person'))continue;if(!bld&&!STK[k]&&!['tree','bush','sakura','person','bench'].includes(k)&&Math.random()<.6)continue;let yaw=rnd(0,TAU);
    if(bld){const ne=nearEdge(px,py);yaw=ne?Math.atan2(ne.x-px,ne.y-py):pick([0,HP,Math.PI,-HP]);
      if(ne&&ne.d<90){const E=RG.edges[ne.e],dx=px-ne.x,dy=py-ne.y,l=Math.hypot(dx,dy)||1,off=E.w/2+SW+3+rnd(...(st.set||[2,6]))+t.d/2;px=ne.x+dx/l*off;py=ne.y+dy/l*off;}}
    else if(['bench','picnic','swings','slide','cart','bike','fountain'].includes(k))yaw=pick([0,HP,Math.PI,-HP]);
    if(!footOK(px,py,t.w+(bld?0:4),t.d+(bld?0:4),yaw,park,bld?SW+1:SW-4))continue;
    if(STK[k]){putStack(k,px,py,yaw);occMark(px,py,t.w,t.d,yaw);continue;}
    const o=aabb(mk(k,px,py,Object.assign({yaw},WSPD[k]?{wb:[px-26,py-26,px+26,py+26],moveT:rnd(0,1)}:{})));occMark(px,py,t.w,t.d,yaw);if(bld)LOTS.push({k,x:px,y:py,yaw,o});}
  // clusters: billboards in Times Square, neon in Shibuya...
  for(const cl of G.clusters){let n=cl.n;for(let k=0;k<cl.n*20&&n>0;k++){const a=rnd(0,TAU),r=Math.sqrt(Math.random())*cl.r,x=cl.x+Math.cos(a)*r,y=cl.y+Math.sin(a)*r;
    const ne=nearEdge(x,y);if(!ne||ne.d<SW-6||ne.d>50)continue;const yaw=Math.atan2(ne.x-x,ne.y-y),t=T[cl.k];if(!footOK(x,y,t.w,t.d,yaw,true,5))continue;
    aabb(mk(cl.k,x,y,{yaw}));occMark(x,y,t.w,t.d,yaw);n--;}}
  contextPasses(G,C.name);
  // zones the spawner refills during the round
  for(let y=0;y<W;y+=160)for(let x=0;x<W;x+=160){let land=0,park=0;
    for(let a=0;a<4;a++)for(let b=0;b<4;b++){const m=maskAt(x+20+a*40,y+20+b*40);if((m&3)===1)land++;if(m===5)park++;}
    if(land<5)continue;const st=G.styles[G.district(x+80,y+80)];blocks.push({x,y,s:160,type:park>8?'park':(st&&st.zone)||'shops'});}
  spawnTraffic(Math.round(RG.total/480));spawnBoats();if(G.cemetery)fillCemetery(G);
  // keep the total points on the map close to Gobble Town's so levels come at the same pace
  // (only buildings are scaled, so the small stuff you eat early on is worth the same everywhere)
  let sm=0,bl=0;for(const o of objs){if(o.t.rr)continue;if(isBld(o.t))bl+=o.t.pts;else sm+=o.t.pts;}PTS_SCALE=1;
  for(const o of objs)if(!o.t.rr)o.pts=isBld(o.t)?Math.max(1,Math.round(o.t.pts*PTS_SCALE)):o.t.pts;PF.all=performance.now()-T0;
}

/* ---------- city plan toolkit ---------- */
function crv(P,n=5){const o=[];for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)];
  for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t,f=c=>.5*(2*p1[c]+(-p0[c]+p2[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t2+(-p0[c]+3*p1[c]-3*p2[c]+p3[c])*t3);o.push([f(0),f(1)]);}}
  o.push(P[P.length-1].slice());return o;}
function plen(P){const c=[0];for(let i=1;i<P.length;i++)c.push(c[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return c;}
function ptAt(P,c,s){let i=1;while(i<P.length-1&&c[i]<s)i++;const L=c[i]-c[i-1]||1,t=clamp((s-c[i-1])/L,0,1);
  return[P[i-1][0]+(P[i][0]-P[i-1][0])*t,P[i-1][1]+(P[i][1]-P[i-1][1])*t,(P[i][0]-P[i-1][0])/L,(P[i][1]-P[i-1][1])/L];}
function resample(P,step){const c=plen(P),T=c[c.length-1],n=Math.max(1,Math.round(T/step)),o=[];for(let k=0;k<=n;k++){const q=ptAt(P,c,T*k/n);o.push([q[0],q[1]]);}return o;}
function wig(P,amp,step=45){const R=resample(P,step);if(!amp)return R;
  for(let i=1;i<R.length-1;i++){const dx=R[i+1][0]-R[i-1][0],dy=R[i+1][1]-R[i-1][1],L=Math.hypot(dx,dy)||1,n=(sr()-.5)*2*amp;R[i]=[R[i][0]-dy/L*n,R[i][1]+dx/L*n];}
  return crv(R,2);}
function offs(P,d){return P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return[p[0]-dy/L*d,p[1]+dx/L*d];});}
function ell(x,y,rx,ry,rot=0,n=44,amp=0){const j=[];for(let i=0;i<n;i++)j.push(1+(sr()-.5)*2*amp);const o=[];
  for(let i=0;i<n;i++){const a=i/n*TAU,u=Math.cos(a)*rx*j[i],v=Math.sin(a)*ry*j[i];o.push([x+u*Math.cos(rot)-v*Math.sin(rot),y+u*Math.sin(rot)+v*Math.cos(rot)]);}return o;}
const closed=P=>P.concat([P[0]]);
const band=(P,w)=>offs(P,w/2).concat(offs(P,-w/2).reverse());
function lineAt(P,v,axis){// value of the other coordinate where a polyline crosses axis value v (axis 0: given x find y)
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];if((a[axis]-v)*(b[axis]-v)<=0&&a[axis]!==b[axis]){const t=(v-a[axis])/(b[axis]-a[axis]);return a[1-axis]+(b[1-axis]-a[1-axis])*t;}}
  return null;}
// Each real city is drawn in a 2880-wide plan; the map is now bigger (about 1.3x the area), so plan shapes are scaled up by SC
// while street spacing stays the same: that gives more blocks rather than bigger ones.
const PW=2880;let SC=W/PW;
const scPts=P=>{for(const p of P){p[0]*=SC;p[1]*=SC;}};
function scShape(s,seen){if(!s||seen.has(s))return;seen.add(s);if(Array.isArray(s)){scPts(s);return;}if(s.r!==undefined){s.x*=SC;s.y*=SC;s.r*=SC;if(s.r0)s.r0*=SC;return;}if(s.rr){s.x*=SC;s.y*=SC;}}
function scalePlan(G){const seen=new Set();for(const k of['land','lakes','parks','noroad'])for(const s of G[k])scShape(s,seen);
  for(const r of G.rivers.concat(G.flow||[]))if(!seen.has(r.pts)){seen.add(r.pts);scPts(r.pts);}
  if(G.cemetery)scShape(G.cemetery,seen);for(const L of G.landmarks){L[1]*=SC;L[2]*=SC;}for(const c of G.clusters){c.x*=SC;c.y*=SC;c.r*=SC;c.n=Math.round(c.n*SC*SC);}
  if(G.scramble)G.scramble=[G.scramble[0]*SC,G.scramble[1]*SC];if(G.ward){scPts(G.ward.poly);const w=G.ward.wet;if(w)G.ward.wet=(x,y)=>w(x/SC,y/SC);}if(G.airport&&!seen.has(G.airport))scPts(G.airport);if(G.runways)for(const r of G.runways)scPts(r);const d=G.district;if(d)G.district=(x,y)=>d(x/SC,y/SC);return G;}
// a scaled copy of the water and land so far, for plans that look at the mask while they are still being drawn
function planMask(G){const cp=s=>Array.isArray(s)?s.map(p=>[p[0]*SC,p[1]*SC]):s.r!==undefined?{...s,x:s.x*SC,y:s.y*SC,r:s.r*SC,r0:s.r0&&s.r0*SC}:{...s,x:s.x*SC,y:s.y*SC};
  buildMask({land:G.land.map(cp),lakes:G.lakes.map(cp),parks:G.parks.map(cp),rivers:G.rivers.map(r=>({...r,pts:r.pts.map(p=>[p[0]*SC,p[1]*SC])}))});}
const pMaskAt=(x,y)=>maskAt(x*SC,y*SC),pIsLand=(x,y)=>isLand(x*SC,y*SC);
// turn a real latitude/longitude into plan units, for a city centred on latC,lonC at m metres per unit
const geoLL=(latC,lonC,m)=>(lat,lon)=>[1440+(lon-lonC)*111320*Math.cos(latC*Math.PI/180)/m,1440-(lat-latC)*110950/m];
function kit(seed){srand(seed);const G={land:[],lakes:[],rivers:[],parks:[],noroad:[],segs:[],landmarks:[],clusters:[],styles:{}};
  // street sizes: local streets, collectors, and two-lanes-each-way arterials (boulevards get a planted median)
  G.sid=0;G.road=(P,w=46,o)=>{w=w<=36?46:w<=42?54:w<=46?66:w<=58?76:o&&o.blvd?112:96;const sid=o&&o.sid||++G.sid,k=o&&o.raw?1:SC;
    if(o&&o.clip&&!o.raw){const c=o.clip;o=Object.assign({},o,{clip:(x,y)=>c(x/SC,y/SC)});}
    for(let i=0;i<P.length-1;i++)G.segs.push(Object.assign({x1:P[i][0]*k,y1:P[i][1]*k,x2:P[i+1][0]*k,y2:P[i+1][1]*k,w},o||{},{sid,raw:undefined}));};
  // a street grid at any angle; amp makes the streets crooked
  G.grid=o=>{const pc=o.clip;o=Object.assign({},o,{x:o.x*SC,y:o.y*SC,hw:o.hw*SC,hh:o.hh*SC,clip:pc&&((x,y)=>pc(x/SC,y/SC)),sx:o.sx+24,sy:o.sy+24,sid:++G.sid});(G.gr||(G.gr=[])).push({x:o.x,y:o.y,a:o.a||0,clip:o.clip});const c=Math.cos(o.a||0),s=Math.sin(o.a||0),P=(u,v)=>[o.x+u*c-v*s,o.y+u*s+v*c];
    for(const[dirU,sp,ext,span]of[[true,o.sy,o.hh,o.hw],[false,o.sx,o.hw,o.hh]]){let k=0;
      const ph=dirU?(o.phy!==undefined?o.phy:o.ph):(o.phx!==undefined?o.phx:o.ph);for(let q=-ext+(ph!==undefined?ph:srr(0,sp));q<=ext;q+=sp,k++){const art=o.ev&&k%o.ev===(o.evo||0);
        let L=dirU?[P(-span,q),P(span,q)]:[P(q,-span),P(q,span)];L=wig(L,o.amp||0,o.amp?45:200);
        G.road(L,art?o.w2:o.w,{clip:o.clip,blvd:!!(art&&o.blvd),sid:o.sid,raw:1});}}};
  // a bridge, stretched past both banks so it meets the streets on each side
  G.bridge=(a,b,w=56,ext=45)=>{if(!G._pm){planMask(G);G._pm=1;}const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,dry=(x,y)=>(pMaskAt(x,y)&3)===1;
    // walk each end out until it is on dry land, then a little further, so it always meets the streets on the bank
    const out=(p,s)=>{let d=0;while(d<400&&!dry(p[0]+ux*s*d,p[1]+uy*s*d))d+=8;d+=ext;return[p[0]+ux*s*d,p[1]+uy*s*d];};
    G.road([out(a,-1),out(b,1)],w,{bridge:true,free:true});};
  G.rotary=(x,y,r,w=46)=>{r+=16;G.road(closed(ell(x,y,r,r,0,28)),w,{free:true});G.noroad.push({x,y,r:r-5});G.parks.push({x,y,r:r-w/2-1});G.landmarks.push(['fountain',x,y,0]);};
  // patchwork of little grids, each at its own angle (London, Tokyo)
  G.yawAt=(x,y)=>{let b=null,bd=1e9;for(const s of G.gr||[]){const d=Math.hypot(x-s.x,y-s.y)-(s.R||1e9)*0;if(s.clip&&!s.clip(x,y))continue;if(d<bd){bd=d;b=s;}}return b?-b.a:0;};
  G.patches=(seeds,o)=>{seeds.forEach((sd,i)=>{const clip=(x,y)=>{const d0=Math.hypot(x-sd.x,y-sd.y);if(d0>(o.R||560))return false;
      for(let j=0;j<seeds.length;j++)if(j!==i&&Math.hypot(x-seeds[j].x,y-seeds[j].y)+(o.margin||20)<d0)return false;return o.clip?o.clip(x,y):true;};
    G.grid({x:sd.x,y:sd.y,a:sd.a,hw:o.R||560,hh:o.R||560,sx:sd.sx,sy:sd.sy,w:o.w,amp:o.amp,clip});});};
  return G;}
const seedsIn=(n,f,x0=0,y0=0,x1=PW,y1=PW)=>{const o=[];let g=0;while(o.length<n&&g++<n*50){const x=srr(x0,x1),y=srr(y0,y1);if(f&&!f(x,y))continue;if(o.some(p=>Math.hypot(p.x-x,p.y-y)<260))continue;o.push({x,y});}return o;};

const PLANS={
  // Chicago: real lakefront, Navy Pier and the river's main stem, North and South branches; Loop, Grant Park and Lincoln Park where they really are.
  chicago(){const G=kit(11),AX=0,ll=geoLL(41.8885,-87.632,2.1),D=GEO.chicago;
    for(const p of D.land)G.land.push(p.map(q=>q.slice()));
    const mouth=[ll(41.8889,-87.6040),ll(41.8889,-87.6120),ll(41.8887,-87.6200),ll(41.8878,-87.6290),ll(41.8870,-87.6355)];
    G.rivers.push({pts:crv([...mouth,[1210,1560],[1212,1594],[1192,1835],[1216,2031],[1249,2115],[1332,2560],[1341,2990]],3),w:52});            // main stem + South Branch
    G.rivers.push({pts:crv([[1210,1560],[1147,1401],[1062,1252],[984,1173],[958,1010],[875,945],[754,921],[655,831],[552,804],[434,642],[402,566],[365,354],[298,-60]],3),w:48}); // North Branch
    const lake=(x,y)=>!D.land.some(p=>pip(x,y,p));
    let shoreAt=y=>{for(let x=2880;x>0;x-=10)if(!lake(x,y))return x;return 2880;};
    const grant=[[1736,1640],[shoreAt(1640)-130,1640],[shoreAt(2100)-130,2100],[shoreAt(2540)-130,2540],[1736,2540]];
    const lincoln=[[1400,-60],[shoreAt(-40)-120,-60],[shoreAt(250)-120,250],[1400,250]];
    const union={...(([x,y])=>({x,y}))(ll(41.8840,-87.6655)),r:110},washsq={...(([x,y])=>({x,y}))(ll(41.8999,-87.6311)),r:60};
    G.parks.push(grant,lincoln,union,washsq);G.cemetery=lincoln;
    G.noroad.push(grant,lincoln,{...union,r:union.r-10},{...washsq,r:50});
    G.grid({x:1440,y:1440,a:AX,hw:1600,hh:1600,sx:235,sy:300,w:50,w2:66,ev:4,evo:1,phx:90,phy:60});
    for(const l of D.lsd)G.road(l,76,{blvd:true,free:true});                                                     // Lake Shore Drive
    G.road([ll(41.8916,-87.6110),ll(41.8916,-87.6010)],40,{free:true});                                          // Navy Pier
    G.road([ll(41.8855,-87.6440),ll(41.9090,-87.6750)],58);G.road([ll(41.8840,-87.6470),ll(41.8700,-87.6680)],58); // Milwaukee, Ogden
    G.road([[1736,1640],[1736,2540]],66,{blvd:true});                                                            // Michigan Ave
    const w=ll(41.8789,-87.6340),h=ll(41.8988,-87.6250);
    G.landmarks.push(['cityhall',...ll(41.8837,-87.6320),0],['willis',...w,0],['hancock',...h,0],['bean',...ll(41.8827,-87.6233),0],['buckingham',...ll(41.8758,-87.6189),0],['ferris',...ll(41.8917,-87.6075),0,{water:1}]);
    const loop=(x,y)=>Math.hypot((x-1480)/300,(y-1830)/280);
    G.district=(x,y)=>{const d=loop(x,y);if(d<1)return'core';if(d<1.9||(x>1250&&y<1560&&y>700))return'mid';return'res';};
    G.styles={core:{tint:'#d3d3cf',zone:'downtown',set:[0,4],gap:[3,8],dens:.35,ppl:2.2,tree:.08,front:[['office',3],['tower',3],['apartment',2],['shop',1],['supertall',.35]],fill:[['office',2],['tower',1.5],['tree',1],['bench',.6],['person',1],['trash',.4],['pigeon',.6]]},
      mid:{tint:'#e2d9c6',zone:'shops',set:[0,6],gap:[3,10],dens:.4,ppl:1.3,tree:.25,front:[['threeflat',5],['shop',2],['diner',1],['apartment',1.5],['gas',.4]],fill:[['tree',3],['bush',2],['ball',.5],['bike',.5],['cat',.4],['trash',.6],['threeflat',1]]},
      res:{tint:'#b5d99a',zone:'houses',set:[3,9],gap:[5,12],dens:.45,ppl:.7,tree:.45,front:[['bungalow',6],['threeflat',1.5],['house',1]],fill:[['tree',4],['bush',3],['ball',.6],['flower',.8],['cat',.4],['dog',.4],['bike',.4]]}};
    G.ground='#d9d3c3';G.outer='#d9d3c3'; return G;},

  // New York: real Manhattan, Brooklyn/Queens and Jersey shorelines, Governors, Roosevelt and Liberty islands, real bridge spots.
  newyork(){const G=kit(21),ll=geoLL(40.728,-73.995,3.4),D=GEO.newyork,[ox,oy]=ll(40.7033,-74.0170),cu=.485,su=.875,AX=Math.atan2(-.485,.875);
    const P=(u,v)=>[ox+u*cu+v*su,oy-u*su+v*cu],UV=(x,y)=>{const dx=x-ox,dy=y-oy;return[dx*cu-dy*su,dx*su+dy*cu];};
    const cp=p=>p.map(q=>q.slice());G.land.push(cp(D.man));for(const p of D.bq)G.land.push(cp(p));for(const p of D.nj)G.land.push(cp(p));for(const p of D.isl)G.land.push(cp(p));
    G.flow=[D.man,...D.bq,...D.nj].map(p=>({pts:closed(p.map(q=>q.slice()))}));                                  // shore directions, so bridges keep crossing the water
    const inMan=(x,y)=>pip(x,y,D.man),bk=(x,y)=>D.bq.some(p=>pip(x,y,p)),nj=(x,y)=>D.nj.some(p=>pip(x,y,p));
    (G.gr||(G.gr=[])).push({x:ox,y:oy,a:.506,clip:inMan});
    const cpk=[ll(40.7644,-73.9730),ll(40.7681,-73.9819)],up=P(1200,0);const cpp=[cpk[0],cpk[1],[cpk[1][0]+up[0]-ox,cpk[1][1]+up[1]-oy],[cpk[0][0]+up[0]-ox,cpk[0][1]+up[1]-oy]];
    G.parks.push(cpp);G.noroad.push(cpp);
    const wsq={...(([x,y])=>({x,y}))(ll(40.7308,-73.9973)),r:40};G.parks.push(wsq);G.noroad.push({...wsq,r:34});
    for(const v of[-250,-34,180])G.road([P(780,v),P(3700,v)],62,{blvd:v===-34,clip:inMan});                       // avenues (5th in the middle)
    for(let u=900;u<3700;u+=225)G.road([P(u,-900),P(u,900)],44,{clip:inMan});                                    // cross streets
    G.road([P(780,-900),P(780,900)],54,{clip:inMan});                                                            // Houston St
    G.road(crv([ll(40.7047,-74.0130),ll(40.7200,-74.0040),ll(40.7359,-73.9911),ll(40.7411,-73.9897),ll(40.7580,-73.9855),ll(40.7680,-73.9819)],3),56,{clip:inMan}); // Broadway
    const dseeds=[[250,-60,.5],[480,180,-.35],[560,-260,.15],[700,350,.3]].map(([u,v,a])=>{const[x,y]=P(u,v);return{x,y,a:AX+a,sx:118,sy:128};});
    G.patches(dseeds,{R:420,w:40,amp:9,clip:(x,y)=>UV(x,y)[0]<800&&inMan(x,y)});
    for(const[a,b]of[[[40.7081,-74.0002],[40.7032,-73.9925]],[[40.7130,-73.9936],[40.7004,-73.9883]],[[40.7180,-73.9790],[40.7110,-73.9620]],[[40.7590,-73.9600],[40.7530,-73.9440]]])
      G.bridge(ll(...a),ll(...b),54);                                                                          // Brooklyn, Manhattan, Williamsburg, Queensboro
    G.grid({...(([x,y])=>({x,y}))(ll(40.7050,-73.9700)),a:AX+.25,hw:1700,hh:1700,sx:175,sy:200,w:46,w2:60,ev:4,clip:bk});
    G.grid({...(([x,y])=>({x,y}))(ll(40.7300,-74.0500)),a:AX-.12,hw:1800,hh:1800,sx:180,sy:190,w:46,w2:60,ev:4,clip:nj});
    G.landmarks.push(['empire',...ll(40.7484,-73.9857),AX],['chrysler',...ll(40.7516,-73.9755),AX],['liberty',...ll(40.6892,-74.0445),-.6,{water:1}]);
    G.clusters.push({...(([x,y])=>({x,y}))(ll(40.7580,-73.9855)),r:150,k:'billboard',n:16});
    G.district=(x,y)=>{if(bk(x,y))return'bk';if(nj(x,y))return'jc';const[u]=UV(x,y);
      if(u<800)return'fidi';if(u<1350)return'mid';if(u<2300)return'fidi';return'res';};
    G.styles={fidi:{tint:'#d0d0cd',zone:'downtown',set:[0,2],gap:[2,5],dens:.4,ppl:2.6,tree:.05,front:[['nysetback',3],['office',2],['tower',1.5],['supertall',.4],['apartment',1.5],['tenement',1]],fill:[['office',1.5],['nysetback',1],['apartment',1],['person',2],['bench',.8],['tree',1],['cart',.4],['phone',.3],['trash',.5],['pigeon',.8]],dens:.5},
      mid:{tint:'#e0d6c4',zone:'shops',set:[0,0],gap:[1,4],dens:.35,ppl:1.8,tree:.15,front:[['tenement',5],['brownstone',1.5],['shop',1.5],['diner',.8]],fill:[['tree',2],['trash',1],['bike',.6],['cat',.3],['person',1.2],['dumpster',.4],['tenement',1],['bench',.5],['flower',.6]],dens:.5},
      res:{tint:'#e4dccb',zone:'rows',set:[0,2],gap:[1,4],dens:.4,ppl:1.2,tree:.35,front:[['brownstone',6],['tenement',1.5],['apartment',.8]],fill:[['tree',3],['bush',1.5],['bike',.5],['cat',.4],['dog',.3],['brownstone',.6]]},
      bk:{tint:'#ddd5c2',zone:'rows',set:[0,3],gap:[1,5],dens:.4,ppl:1,tree:.35,front:[['brownstone',5],['tenement',1.5],['house',.7],['shop',1],['diner',.3]],fill:[['tree',3],['bush',1.5],['ball',.4],['bike',.5],['cat',.4],['dog',.3]]},
      jc:{tint:'#d8d6d0',zone:'downtown',set:[0,4],gap:[3,8],dens:.35,ppl:1.4,tree:.15,front:[['apartment',3],['office',2],['tower',1.5],['tenement',2],['shop',1]],fill:[['tree',2],['bench',.5],['person',.6],['office',.6]]}};
    G.ground='#dcd5c5';G.outer='#5fb6df'; return G;},

  // Washington DC: the real Potomac, Washington Channel, Tidal Basin and Anacostia; the Mall from the Lincoln Memorial to the Capitol.
  dc(){const G=kit(31),ll=geoLL(38.889,-77.030,2.2),D=GEO.dc;
    G.land.push([[-60,-60],[2940,-60],[2940,2940],[-60,2940]]);for(const p of D.water)G.lakes.push(p.map(q=>q.slice()));G.maxWet=60;G.flow=D.water.map(p=>({pts:closed(p.map(q=>q.slice()))}));
    const anac=[[2040,2940],[2300,2690],[2550,2400],[2940,2330]];
    const va=(x,y)=>pip(x,y,D.va),se=(x,y)=>{const v=lineAt(anac,x,0);return x>2040&&v!==null&&y>v;},east=(x,y)=>!va(x,y)&&!se(x,y);
    const box=(n,s,w,e)=>[ll(n,w),ll(n,e),ll(s,e),ll(s,w)];
    const mall=box(38.8915,38.8875,-77.0480,-77.0130),cap=box(38.8925,38.8865,-77.0130,-77.0050),wh=box(38.9000,38.8915,-77.0395,-77.0335),ep=box(38.8790,38.8700,-77.0340,-77.0260);
    G.parks.push(mall,cap,wh,{...(([x,y])=>({x,y}))(ll(38.8930,-76.9988)),r:55},{...(([x,y])=>({x,y}))(ll(38.8900,-76.9902)),r:70});
    G.noroad.push(mall,cap,wh,{...(([x,y])=>({x,y}))(ll(38.8930,-76.9988)),r:48},{...(([x,y])=>({x,y}))(ll(38.8900,-76.9902)),r:62});
    G.grid({x:1440,y:1440,a:0,hw:1600,hh:1600,sx:175,sy:175,w:50,w2:60,ev:4,ph:100,clip:east});
    G.road([ll(38.8925,-77.0500),ll(38.8925,-76.9940)],62,{blvd:true,clip:east});G.road([ll(38.8868,-77.0460),ll(38.8868,-76.9940)],62,{blvd:true,clip:east}); // Constitution & Independence
    const av=(a,o)=>G.road(a.map(q=>ll(...q)),62,Object.assign({clip:east},o||{}));
    av([[38.8920,-77.0110],[38.8960,-77.0330],[38.9000,-77.0420],[38.9050,-77.0570]],{blvd:true});            // Pennsylvania Ave
    av([[38.8990,-77.0070],[38.9030,-77.0240],[38.9097,-77.0434],[38.9200,-77.0560]]);                         // Massachusetts Ave
    av([[38.9000,-77.0370],[38.9097,-77.0434],[38.9200,-77.0500]]);                                            // Connecticut Ave
    av([[38.8990,-77.0340],[38.9056,-77.0300],[38.9150,-77.0150]]);                                            // New York Ave
    av([[38.8880,-77.0120],[38.8820,-77.0250]]);av([[38.8890,-77.0050],[38.8790,-76.9870]]);                   // Maryland, Pennsylvania SE
    av([[38.9056,-77.0365],[38.9200,-77.0365]]);av([[38.8930,-76.9988],[38.9020,-76.9988]]);                    // 16th St, 4th St NE
    G.road([ll(38.8862,-77.0505),ll(38.8862,-77.0460),ll(38.8868,-77.0440)],56);                                // Lincoln Memorial to Independence Ave
    for(const[a,b]of[[[38.8862,-77.0505],[38.8835,-77.0620]],[[38.8790,-77.0385],[38.8640,-77.0440]],[[38.8775,-77.0330],[38.8660,-77.0400]],[[38.8710,-77.0090],[38.8620,-77.0050]],[[38.8750,-76.9940],[38.8660,-76.9890]]])
      G.bridge(ll(...a),ll(...b),56);                                                                          // Memorial, 14th St, Roosevelt, South Capitol, 11th St bridges
    for(const[la,lo,r]of[[38.9097,-77.0434,58],[38.9096,-77.0297,50],[38.9056,-77.0365,50],[38.9024,-77.0500,48]])G.rotary(...ll(la,lo),r); // Dupont, Logan, Thomas, Washington circles
    G.grid({...(([x,y])=>({x,y}))(ll(38.8700,-77.0700)),a:.35,hw:1300,hh:1300,sx:210,sy:230,w:46,clip:va});
    G.grid({...(([x,y])=>({x,y}))(ll(38.8600,-76.9800)),a:-.3,hw:1000,hh:1000,sx:200,sy:210,w:46,clip:se});
    G.landmarks.push(['capitol',...ll(38.8899,-77.0091),-HP],['wamonument',...ll(38.8895,-77.0353),0],['lincoln',...ll(38.8893,-77.0502),HP],['whitehouse',...ll(38.8977,-77.0365),0]);
    const[gx,gy]=ll(38.9060,-77.0630);
    G.district=(x,y)=>{if(va(x,y))return'va';if(se(x,y))return'res';const[cx,cy]=ll(38.8960,-77.0300);if(Math.hypot(x-gx,y-gy)<380)return'gtown';
      if(Math.abs(x-cx)<520&&Math.abs(y-cy)<260)return'core';return Math.hypot(x-cx,y-cy)<900?'mid':'res';};
    G.styles={core:{tint:'#dedad0',zone:'downtown',set:[2,8],gap:[4,10],dens:.35,ppl:1.8,tree:.3,front:[['federal',4],['apartment',2],['shop',1.5],['diner',.4]],fill:[['tree',3],['bench',1],['person',1],['flower',1],['federal',.6]]},
      mid:{tint:'#e6dcc8',zone:'rows',set:[2,6],gap:[3,8],dens:.4,ppl:1.2,tree:.35,front:[['dcrow',5],['federal',1],['shop',1.5],['apartment',1]],fill:[['tree',3],['bush',1.5],['bike',.5],['cat',.4],['flower',.8],['bench',.6],['person',.8]],dens:.55},
      res:{tint:'#bcdba0',zone:'houses',set:[4,10],gap:[3,10],dens:.45,ppl:.8,tree:.45,front:[['dcrow',4],['house',2],['victorian',.5]],fill:[['tree',4],['bush',2],['ball',.6],['dog',.4],['cat',.4],['flower',.8]]},
      gtown:{tint:'#e4d3bd',zone:'rows',set:[0,3],gap:[2,6],dens:.4,ppl:1.2,tree:.35,front:[['dcrow',6],['shop',1],['victorian',.6]],fill:[['tree',3],['bush',1.5],['flower',1],['bike',.4]]},
      va:{tint:'#b7d897',zone:'houses',set:[8,16],gap:[6,14],dens:.45,ppl:.6,tree:.45,front:[['house',4],['bungalow',1.5],['apartment',.5]],fill:[['tree',4],['bush',2.5],['ball',.6],['dog',.4],['flower',.8]]}};
    G.ground='#ddd6c6';G.outer='#cfe0b8'; return G;},

  // London: the real bends of the Thames, its bridges and embankments; Westminster, the City, Hyde Park and Regent's Park where they are.
  london(){const G=kit(41),ll=geoLL(51.513,-0.125,2.7),D=GEO.london;
    G.land.push([[-60,-60],[2940,-60],[2940,2940],[-60,2940]]);for(const p of D.water)G.lakes.push(p.map(q=>q.slice()));
    const box=(n,s,w,e)=>[ll(n,w),ll(n,e),ll(s,e),ll(s,w)];
    const hyde=[ll(51.5131,-0.1900),ll(51.5131,-0.1590),ll(51.5027,-0.1530),ll(51.5015,-0.1900)],green=[ll(51.5068,-0.1475),ll(51.5040,-0.1390),ll(51.5018,-0.1425),ll(51.5027,-0.1520)],stj=box(51.5048,51.5010,-0.1400,-0.1290);
    const reg={...(([x,y])=>({x,y}))(ll(51.5300,-0.1560)),r:230};
    G.parks.push(hyde,green,stj,reg);G.noroad.push(hyde,green,stj,{...reg,r:224});
    G.lakes.push(band(crv([ll(51.5085,-0.1750),ll(51.5060,-0.1680),ll(51.5050,-0.1600)],4),40),ell(...ll(51.5025,-0.1340),65,15,-.1,20));   // Serpentine, St James's lake
    planMask(G);const seeds=seedsIn(22,(x,y)=>pMaskAt(x,y)===1).map(s=>({x:s.x,y:s.y,a:srr(-.7,.7),sx:srr(185,225),sy:srr(190,235)}));
    G.patches(seeds,{R:520,w:40,amp:9,margin:10});
    for(const l of D.emb)G.road(l,48);G.flow=D.emb.map(p=>({pts:p.map(q=>q.slice())}));                                                                           // embankments
    for(const b of D.bridges)G.bridge(b[0],b[1],52,60);
    G.road(wig([ll(51.5131,-0.1590),ll(51.5152,-0.1418),ll(51.5163,-0.1300)],8),56);                            // Oxford St
    G.road([ll(51.5131,-0.1590),ll(51.5027,-0.1530)],58);                                                        // Park Lane
    G.road([ll(51.5027,-0.1530),ll(51.5100,-0.1347)],56);G.road([ll(51.5152,-0.1418),ll(51.5100,-0.1347),ll(51.5080,-0.1281)],56); // Piccadilly, Regent St
    G.road([ll(51.5080,-0.1281),ll(51.5115,-0.1160),ll(51.5138,-0.1040),ll(51.5138,-0.0984),ll(51.5133,-0.0890)],56);            // Strand to Bank
    G.road([ll(51.5080,-0.1281),ll(51.5010,-0.1260)],56);                                                        // Whitehall
    G.road(closed(ell(reg.x,reg.y,244,244,0,32)),44,{free:true});                                               // Outer Circle
    G.rotary(...ll(51.5027,-0.1530),56);
    G.landmarks.push(['bigben',...ll(51.5007,-0.1262),0,{fit:1}],['eye',...ll(51.5033,-0.1190),1.02,{fit:1}],['towerbridge',...ll(51.5055,-0.0754),HP+.1,{water:1}],['stpauls',...ll(51.5138,-0.0984),0],['gherkin',...ll(51.5145,-0.0803),0],['shard',...ll(51.5045,-0.0865),0]);
    G.clusters.push({...(([x,y])=>({x,y}))(ll(51.5100,-0.1347)),r:90,k:'billboard',n:6});
    const[bx,by]=ll(51.5133,-0.0890),[wx,wy]=ll(51.5110,-0.1350);
    G.district=(x,y)=>Math.hypot(x-bx,y-by)<380?'core':Math.hypot((x-wx)/700,(y-wy)/480)<1?'mid':'res';
    G.styles={core:{tint:'#d4d2cc',zone:'downtown',set:[0,3],gap:[2,6],dens:.35,ppl:2.2,tree:.1,front:[['office',3],['tower',2],['pub',1],['terrace',.6],['shop',1]],fill:[['office',2],['tower',1],['person',1],['bench',.5],['pigeon',.6],['tree',1]]},
      mid:{tint:'#e2dccd',zone:'shops',set:[0,3],gap:[1,5],dens:.4,ppl:1.6,tree:.25,front:[['terrace',5],['pub',2],['shop',2],['victorian',1],['apartment',.8]],fill:[['tree',3],['bush',1.5],['bike',.5],['pigeon',.5],['cat',.3],['terrace',.6]]},
      res:{tint:'#c2dca8',zone:'rows',set:[2,8],gap:[2,8],dens:.45,ppl:.9,tree:.4,front:[['terrace',4],['victorian',3],['house',1],['pub',.6]],fill:[['tree',4],['bush',2.5],['ball',.5],['cat',.4],['dog',.3],['flower',.8]]}};
    G.ground='#dcd6c6';G.outer='#cfe0b8'; return G;},

  // Tokyo: real Tokyo Bay shore and Sumida River; the Imperial Palace, Yamanote line loop, Shinjuku, Shibuya, Ginza, Asakusa and the towers where they are.
  tokyo(){const G=kit(51),ll=geoLL(35.685,139.754,3.8),D=GEO.tokyo,C0=ll(35.6852,139.7528);
    for(const p of D.land)G.land.push(p.map(q=>q.slice()));
    G.rivers.push({pts:crv([ll(35.7400,139.8150),ll(35.7270,139.8120),ll(35.7160,139.8060),ll(35.7100,139.7990),ll(35.7060,139.7950),ll(35.6930,139.7880),ll(35.6870,139.7910),ll(35.6820,139.7900),ll(35.6760,139.7860),ll(35.6700,139.7800),ll(35.6640,139.7740),ll(35.6550,139.7720)],3),w:70}); // Sumida River
    const pal={x:C0[0],y:C0[1]};G.parks.push({...pal,r:170});G.lakes.push({...pal,r:220,r0:172});G.noroad.push({...pal,r:232});
    const sj=ll(35.7148,139.7967),temple=[[sj[0]-110,sj[1]-120],[sj[0]+110,sj[1]-120],[sj[0]+110,sj[1]+110],[sj[0]-110,sj[1]+110]];
    const shiba={...(([x,y])=>({x,y}))(ll(35.6570,139.7480)),r:120},ueno=ell(...ll(35.7150,139.7730),150,120,.2),gyoen=ell(...ll(35.6852,139.7101),170,110,0),yoyogi=ell(...ll(35.6740,139.6970),150,190,.2),hibiya={...(([x,y])=>({x,y}))(ll(35.6737,139.7564)),r:65};
    G.parks.push(temple,shiba,ueno,gyoen,yoyogi,hibiya);G.noroad.push(temple,{...shiba,r:110},ueno,gyoen,yoyogi,{...hibiya,r:58});
    const dry=(x,y)=>pMaskAt(x,y)!==0;
    G.road(closed(ell(pal.x,pal.y,252,252,0,32)),54,{free:true});                                               // around the palace moat
    const yam=[[35.6812,139.7671],[35.6918,139.7709],[35.6984,139.7731],[35.7075,139.7745],[35.7141,139.7774],[35.7280,139.7710],[35.7360,139.7470],[35.7295,139.7109],[35.7128,139.7038],[35.6896,139.7006],[35.6830,139.7020],[35.6702,139.7027],[35.6595,139.7005],[35.6467,139.7101],[35.6300,139.7300],[35.6555,139.7570],[35.6663,139.7583],[35.6750,139.7630]].map(q=>ll(...q));
    G.road(closed(crv(closed(yam),3)),60,{bridge:true,clip:dry});                                              // Yamanote line loop
    for(let i=0;i<8;i++){const a=i/8*TAU+.2;G.road(wig([[pal.x+Math.cos(a)*252,pal.y+Math.sin(a)*252],[pal.x+Math.cos(a)*2600,pal.y+Math.sin(a)*2600]],25,60),62,{bridge:true,clip:dry});}
    planMask(G);const seeds=seedsIn(26,(x,y)=>pIsLand(x,y)&&Math.hypot(x-pal.x,y-pal.y)>300).map(s=>({x:s.x,y:s.y,a:srr(-.8,.8),sx:srr(165,200),sy:srr(165,200)}));
    G.patches(seeds,{R:480,w:36,amp:5,margin:10,clip:dry});
    G.landmarks.push(['castle',pal.x,pal.y,0],['pagoda',sj[0]+40,sj[1]-40,0],['torii',sj[0]+40,sj[1]+80,0],['tokyotower',...ll(35.6586,139.7454),0],['skytree',...ll(35.7101,139.8107),0]);
    const sh=ll(35.6595,139.7005),sk=ll(35.6896,139.7006),ak=ll(35.6984,139.7731),gz=ll(35.6717,139.7650);
    for(const[[x,y],r,n]of[[sh,170,14],[sk,200,12],[ak,140,8],[gz,140,8]])G.clusters.push({x,y,r,k:'billboard',n});
    G.scramble=sh;
    const hub=(x,y,[X,Y],R)=>Math.hypot(x-X,y-Y)<R,ts=ll(35.6812,139.7671),ik=ll(35.7295,139.7109),rp=ll(35.6628,139.7310),as=ll(35.7120,139.7950);
    G.district=(x,y)=>hub(x,y,sk,320)||hub(x,y,ts,280)?'core':hub(x,y,sh,280)||hub(x,y,gz,240)||hub(x,y,ak,220)||hub(x,y,ik,240)||hub(x,y,rp,200)||hub(x,y,as,200)?'shop':'res';
    G.styles={core:{tint:'#d2d3d4',zone:'downtown',set:[0,3],gap:[2,6],dens:.4,ppl:2.6,tree:.08,front:[['office',3],['tower',3],['supertall',.5],['tkapt',1.5],['pencil',1.5]],fill:[['office',2],['tower',1],['person',1],['vending',.5],['tree',1],['bike',.5]]},
      shop:{tint:'#dedbd5',zone:'shops',set:[0,1],gap:[0,3],dens:.4,ppl:2.4,tree:.08,front:[['pencil',5],['konbini',2],['tkapt',2],['shop',1],['diner',.5]],fill:[['pencil',1.5],['vending',1],['bike',1],['person',.8],['tree',.6],['tkapt',.6]]},
      res:{tint:'#d9dccb',zone:'houses',set:[0,4],gap:[1,5],dens:.55,ppl:.9,tree:.2,front:[['jhouse',6],['tkapt',1.5],['konbini',.8],['pencil',1]],fill:[['jhouse',2.5],['tree',2],['bush',1.2],['vending',.6],['bike',.8],['cat',.4]]}};
    G.ground='#dcd8cc';G.outer='#cfd6c4'; return G;},
};

/* ---------- Chicago ward levels ---------- */
// The ward fills the map; everything outside its real 2023 boundary is out of bounds (mask value 3), painted as the rest of the city,
// the lake or the suburbs. Streets are Chicago's grid plus the ward's real big streets; landmarks sit at their real spots.
const B64U='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function wardBits(str){const R=96,b=new Uint8Array(R*R);for(let k=0;k<str.length;k++){const v=B64U.indexOf(str[k]);for(let q=0;q<6;q++){const i=k*6+q;if(i<R*R)b[i]=(v>>(5-q))&1;}}return b;}
PLANS.ward=function(id){const WD=WARDS[id],n=WD.n,CG=PLANS.chicago(),G=kit(60+n),ll=geoLL(WD.lat,WD.lon,WD.m),L=(a,b)=>ll(a,b);
  // ll from Chicago's own plan back to latitude/longitude, to reuse its river and shoreline
  const cK=111320*Math.cos(41.8885*Math.PI/180),fromChi=(x,y)=>[41.8885-(y-1440)*2.1/110950,-87.632+(x-1440)*2.1/cK],
    toChi=(lat,lon)=>geoLL(41.8885,-87.632,2.1)(lat,lon),ward=WD.poly.map(([lo,la])=>ll(la,lo));
  const inPlan=(x,y)=>x>-40&&y>-40&&x<2920&&y<2920;
  G.land.push([[-80,-80],[2960,-80],[2960,2960],[-80,2960]]);
  const D=GEO.chicago,unproj=(x,y)=>{const la=WD.lat-(y-1440)*WD.m/110950,lo=WD.lon+(x-1440)*WD.m/(111320*Math.cos(WD.lat*Math.PI/180));return[la,lo];};
  // inside Chicago's own plan, water is wherever that plan has no land (the harbour by Navy Pier, the lake edge)
  const wet=(x,y)=>{const[la,lo]=unproj(x,y),q=toChi(la,lo);if(q[0]<0||q[1]<0||q[0]>2880||q[1]>2880)return false;return !D.land.some(P=>pip(q[0],q[1],P));};
  G.ward={n,poly:ward,bits:wardBits(WD.city),lake:WD.lake,wet:WD.lake?wet:null};
  for(const r of CG.rivers){const pts=r.pts.map(([x,y])=>{const[la,lo]=fromChi(x,y);return ll(la,lo);});if(pts.some(([x,y])=>inPlan(x,y)))G.rivers.push({pts,w:r.w*2.1/WD.m*.8});}
  const AX=0,mark=(k,la,lo,yaw=0,o)=>G.landmarks.push([k,...L(la,lo),yaw,o]);
  const sty=JSON.parse(JSON.stringify(CG.styles));G.styles=sty;
  const art=(P,w=66,o)=>G.road(P.map(([a,b])=>L(a,b)),w,o);
  const pk=P=>{const s=P.map(([a,b])=>L(a,b));G.parks.push(s);G.noroad.push(s);return s;};
  let district=()=>'mid';
  if(n===42){// The Loop, River North and Streeterville: towers everywhere, Grant and Millennium Park, Navy Pier
    G.grid({x:1440,y:1440,a:AX,hw:1700,hh:1700,sx:190,sy:220,w:50,w2:66,ev:3,evo:1,phx:40,phy:30});
    art([[41.8735,-87.6243],[41.9025,-87.6243]],66,{blvd:true});
    pk([[41.8846,-87.6243],[41.8846,-87.6168],[41.8735,-87.6168],[41.8735,-87.6243]]);
    for(const l of D.lsd)G.road(l.map(([x,y])=>{const[la,lo]=fromChi(x,y);return ll(la,lo);}),76,{blvd:true,free:true});
    mark('bean',41.8827,-87.6233);mark('willis',41.8789,-87.6359);mark('cityhall',41.8837,-87.6320);mark('buckingham',41.8758,-87.6189);
    mark('trumptower',41.8889,-87.6264);mark('ferris',41.8917,-87.6075);
    district=()=>'core';}
  else if(n===44){// Lakeview: three-flats, Clark and Broadway shops, Wrigley Field, the rainbow pylons on Halsted, the lakefront park
    G.grid({x:1440,y:1440,a:AX,hw:1700,hh:1700,sx:200,sy:250,w:50,w2:66,ev:4,evo:2,phx:60,phy:40});
    art([[41.9326,-87.6445],[41.9411,-87.6489],[41.9468,-87.6538],[41.9545,-87.6585]],66);         // Clark St
    art([[41.9326,-87.6430],[41.9400,-87.6440],[41.9480,-87.6475],[41.9545,-87.6495]],58);         // Broadway
    const lsd=[[41.9310,-87.6352],[41.9370,-87.6370],[41.9420,-87.6385],[41.9485,-87.6440],[41.9530,-87.6470]];
    art(lsd,76,{blvd:true,free:true});
    pk(lsd.concat([[41.9530,-87.6300],[41.9310,-87.6250]]));
    mark('wrigley',41.9484,-87.6553);for(const la of[41.9402,41.9418,41.9434,41.9450])mark('pylon',la,-87.6497);
    district=(x,y)=>{const[la,lo]=unproj(x,y);return lo<-87.6600?'res':'mid';};}
  else if(n===4){// South Loop, Museum Campus, Soldier Field, McCormick Place, Bronzeville
    G.grid({x:1440,y:1440,a:AX,hw:1700,hh:1700,sx:220,sy:260,w:50,w2:66,ev:4,evo:1,phx:70,phy:50});
    const lsd=[[41.8770,-87.6205],[41.8670,-87.6165],[41.8560,-87.6135],[41.8460,-87.6085],[41.8350,-87.6030],[41.8250,-87.5975],[41.8150,-87.5905],[41.7990,-87.5835]];
    art(lsd,76,{blvd:true,free:true});
    pk(lsd.concat([[41.7990,-87.5700],[41.8780,-87.6000]]));
    art([[41.8740,-87.6170],[41.7990,-87.6170]],66,{blvd:true});                                    // King Drive (and Museum Campus road)
    mark('soldier',41.8623,-87.6150,0,{water:1});mark('fieldmuseum',41.8663,-87.6170);mark('mccormick',41.8515,-87.6155);mark('monument',41.8336,-87.6197);
    district=(x,y)=>{const[la]=unproj(x,y);return la>41.8600?'core':la>41.8420?'mid':'res';};}
  else if(n===25){// Pilsen and Little Village: 18th Street and 26th Street shops, murals, the arch, the Mexican art museum
    G.grid({x:1440,y:1440,a:AX,hw:1700,hh:1700,sx:200,sy:240,w:50,w2:66,ev:4,evo:0,phx:50,phy:70});
    art([[41.8576,-87.7100],[41.8576,-87.6380]],66);art([[41.8445,-87.7100],[41.8445,-87.6600]],66);   // 18th St, 26th St
    art([[41.8590,-87.6560],[41.8400,-87.6850]],58);                                                 // Blue Island Ave
    pk([[41.8578,-87.6788],[41.8578,-87.6742],[41.8545,-87.6742],[41.8545,-87.6788]]);               // Harrison Park
    mark('lvarch',41.8445,-87.7055);mark('mexart',41.8562,-87.6727);
    district=(x,y)=>{const[la]=unproj(x,y);return Math.abs(la-41.8576)<.0022||Math.abs(la-41.8445)<.0018?'mid':'res';};}
  else if(n===41){// Norwood Park and Edison Park bungalows, and O'Hare airport in the west
    G.grid({x:1440,y:1440,a:AX,hw:1700,hh:1700,sx:200,sy:240,w:50,w2:66,ev:4,evo:1,phx:50,phy:60});
    art([[41.9700,-87.7770],[41.9900,-87.8220],[42.0140,-87.8650]],66);                                // Northwest Highway
    art([[41.9690,-87.7800],[41.9720,-87.8400],[41.9760,-87.8820]],76,{blvd:true});                    // Kennedy Expressway
    const air=[[42.0120,-87.9460],[42.0120,-87.8840],[41.9950,-87.8840],[41.9850,-87.8770],[41.9500,-87.8770],[41.9500,-87.9460]];
    G.airport=air.map(([a,b])=>L(a,b));G.noroad.push(G.airport);
    G.runways=[[41.9952,-87.9300,41.9952,-87.8880],[41.9860,-87.9330,41.9860,-87.8900],[41.9680,-87.9330,41.9680,-87.8870],[41.9590,-87.9200,41.9590,-87.8900],[41.9690,-87.9220,41.9960,-87.8960]].map(([a,b,c,d])=>[L(a,b),L(c,d)]);
    mark('terminal',41.9779,-87.9070);mark('terminal',41.9745,-87.9020,HP);mark('atctower',41.9806,-87.9000);
    for(const[la,lo,yw]of[[41.9800,-87.9120,0],[41.9805,-87.9050,0],[41.9755,-87.9110,Math.PI],[41.9730,-87.9070,Math.PI],[41.9770,-87.8975,HP],[41.9860,-87.9200,HP],[41.9680,-87.9150,-HP],[41.9952,-87.9100,HP]])
      mark('plane',la,lo,yw,{fit:1});
    district=(x,y)=>{if(inShape(x,y,G.airport))return'airport';return'res';};
    sty.airport={tint:'#bdbab2',zone:'park',dens:.05,fill:[['cone',1]]};}
  // nothing is built outside the ward: those cells get mask 3 in buildMask
  G.bigMax=Math.min(40,Math.round({42:28,44:5,4:10,25:4,41:3}[n]*(W/WBASE)**2));   // same density of tall stacks however big the ward grew
  G.district=district;G.ground='#d9d3c3';G.outer=WD.lake?'#5fb6df':'#c6cfb0';return G;};

/* ---------- painting a natural city ---------- */
// outside the ward: the rest of Chicago in a quiet grey street pattern, Lake Michigan, or the suburbs; then a bold ward border
function paintWardEdge(G){const wd=G.ward,R=96,cs=W/R,WAT='#5fb6df';
  g.save();g.beginPath();g.rect(-10,-10,W+20,W+20);shapePath(wd.poly);g.clip('evenodd');
  g.fillStyle='#cdc6b6';g.fillRect(-10,-10,W+20,W+20);
  g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=10;for(let x=60;x<W;x+=180){g.beginPath();g.moveTo(x,0);g.lineTo(x,W);g.stroke();}for(let y=40;y<W;y+=210){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
  // lake or suburbs on top: the 96x96 bitmap drawn smoothed and sharpened, so the shore is a soft curve rather than steps
  const sm=document.createElement('canvas');sm.width=sm.height=R;const sc=sm.getContext('2d'),im=sc.createImageData(R,R),hx=parseInt((wd.lake?WAT:'#c6cfb0').slice(1),16),col={r:(hx>>16)/255,g:(hx>>8&255)/255,b:(hx&255)/255};
  for(let q=0;q<R*R;q++){im.data[q*4]=col.r*255;im.data[q*4+1]=col.g*255;im.data[q*4+2]=col.b*255;im.data[q*4+3]=wd.bits[q]?0:255;}sc.putImageData(im,0,0);
  const big=document.createElement('canvas');big.width=big.height=384;const bc=big.getContext('2d');bc.imageSmoothingEnabled=true;bc.drawImage(sm,0,0,384,384);
  const bd=bc.getImageData(0,0,384,384);for(let q=3;q<bd.data.length;q+=4)bd.data[q]=bd.data[q]>110?255:0;bc.putImageData(bd,0,0);
  g.imageSmoothingEnabled=true;g.drawImage(big,0,0,W,W);
  g.fillStyle='rgba(40,46,80,.28)';g.fillRect(-10,-10,W+20,W+20);g.restore();
  g.beginPath();shapePath(wd.poly);g.lineJoin='round';g.strokeStyle='#1d2450';g.lineWidth=16;g.stroke();
  g.setLineDash([26,18]);g.strokeStyle='#ffd23f';g.lineWidth=7;g.stroke();g.setLineDash([]);}

function shapePath(s){if(s.r!==undefined){g.moveTo(s.x+s.r,s.y);g.arc(s.x,s.y,s.r,0,TAU);if(s.r0){g.moveTo(s.x+s.r0,s.y);g.arc(s.x,s.y,s.r0,TAU,0,true);}return;}
  g.moveTo(s[0][0],s[0][1]);for(let i=1;i<s.length;i++)g.lineTo(s[i][0],s[i][1]);g.closePath();}
function polyStroke(P,col,w){g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(P[0][0],P[0][1]);for(let i=1;i<P.length;i++)g.lineTo(P[i][0],P[i][1]);g.stroke();}
function paintCity(){const G=CITYGEO,WAT='#5fb6df';
  rect(0,0,W,W,WAT);
  g.save();g.beginPath();for(const s of G.land)shapePath(s);g.clip();
  rect(0,0,W,W,G.ground);
  for(let y=12;y<W;y+=24)for(let x=12;x<W;x+=24){const st=G.styles[G.district(x,y)];if(st&&st.tint)disk(x+hash(x,y)*8-4,y+hash(y,x)*8-4,19,st.tint);}
  g.fillStyle='#94d894';g.beginPath();for(const s of G.parks)shapePath(s);g.fill();
  if(G.cemLanes)for(const l of G.cemLanes)polyStroke(l,'#d8cba5',10);
  for(const s of G.parks)if(s.r===undefined&&s.length>3&&s!==G.cemetery){let cx=0,cy=0;for(const p of s){cx+=p[0];cy+=p[1];}cx/=s.length;cy/=s.length;
    g.save();g.beginPath();shapePath(s);g.clip();for(let k=0;k<s.length;k+=Math.max(1,Math.floor(s.length/4)))polyStroke(crv([[cx,cy],[(cx+s[k][0])/2+20,(cy+s[k][1])/2-15],s[k]],6),'#e6d7ae',8);g.restore();}
  for(const s of G.lakes){g.beginPath();shapePath(s);g.strokeStyle='#d6c9a5';g.lineWidth=12;g.stroke();g.fillStyle=WAT;g.fill();}
  for(const r of G.rivers){polyStroke(r.pts,'#d6c9a5',r.w+12);}
  for(const r of G.rivers){polyStroke(r.pts,WAT,r.w);}
  if(G.airport){g.fillStyle='#b9b6ae';g.beginPath();shapePath(G.airport);g.fill();
    for(const[a,b]of G.runways){polyStroke([a,b],'#5d6066',64);polyStroke([a,b],'#ffffff',3);}
    g.setLineDash([]);}
  g.restore();
  if(!G.ward){g.beginPath();for(const s of G.land)shapePath(s);g.strokeStyle='#d8cba5';g.lineWidth=8;g.stroke();}
  if(G.ward)paintWardEdge(G);
  for(const L of G.lm){if(L.water)continue;const t=T[L.k];g.save();g.translate(L.x,L.y);g.rotate(-L.yaw);rounded(-t.w/2-14,-t.d/2-14,t.w+28,t.d+28,10,'#ddd6c8');g.restore();}
}

/* ================= 3D setup ================= */
const canvas=$('c');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,stencil:true,powerPreference:'high-performance'});}
catch { renderer = null; }
const canvasView = renderer ? null : new CanvasView(canvas);
// ?bg=1: the games home page shows this city moving behind its buttons. No menus, no saving, lighter drawing.
const BG=new URLSearchParams(location.search).has('bg');
const DPR=Math.min(BG?1.5:2,window.devicePixelRatio||1);
if (renderer) {
renderer.setPixelRatio(DPR);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=.92;
}
const scene=new THREE.Scene();
const SKY=new THREE.Color('#cfe0ea');scene.background=new THREE.Color('#9cc4e4');scene.fog=new THREE.Fog(SKY,1500,4000);
const camera=new THREE.PerspectiveCamera(38,1,10,9000);
let CW=0,CH=0,playPitch=0,PITCH=0;
function resize(){CW=innerWidth;CH=innerHeight;if(renderer)renderer.setSize(CW,CH);else canvasView.resize(CW,CH);camera.aspect=CW/CH;camera.updateProjectionMatrix();PITCH=playPitch=THREE.MathUtils.degToRad(CW/CH>1.15?48:40);}
addEventListener('resize',resize);resize();

const hemi=new THREE.HemisphereLight(0xdbe8ff,0x8a8070,.55);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff0dc,3.6);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.6;
sun.shadow.camera.near=50;sun.shadow.camera.far=3500;
scene.add(sun,sun.target);
const SUN_DIR=new THREE.Vector3(-0.42,1,0.38).normalize();

/* ---------- model building (merged, vertex-coloured, low-poly) ---------- */
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_v=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color();
class Parts{
  constructor(){this.list=[];}
  add(geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
    _e.set(rx,ry,rz);_q.setFromEuler(_e);_m.compose(_v.set(x,y,z),_q,_s.set(sx,sy,sz));
    const g=geo.index?geo.toNonIndexed():geo;g.deleteAttribute('uv');g.applyMatrix4(_m);
    if(g!==geo)geo.dispose();
    this.list.push([g,color===null?null:new THREE.Color(color),glossOf(color,this.g0),this.part||0]);return this;}
  box(w,h,d,color,x=0,y=0,z=0,ry=0,rx=0,rz=0){return this.add(new THREE.BoxGeometry(w,h,d),color,x,y+h/2,z,rx,ry,rz);}
  cyl(rt,rb,h,seg,color,x=0,y=0,z=0){return this.add(new THREE.CylinderGeometry(rt,rb,h,seg),color,x,y+h/2,z);}
  ball(r,color,x=0,y=0,z=0,detail=1,sx=1,sy=1,sz=1){return this.add(new THREE.IcosahedronGeometry(r,detail),color,x,y,z,0,0,0,sx,sy,sz);}
  addQ(geo,color,pos,quat,sc=1){_m.compose(pos,quat,_s.set(sc,sc,sc));
    const g=geo.index?geo.toNonIndexed():geo;g.deleteAttribute('uv');g.applyMatrix4(_m);if(g!==geo)geo.dispose();
    this.list.push([g,new THREE.Color(color),glossOf(color,this.g0),this.part||0]);return this;}
  plane(w,h,color,x,y,z,ry=0){return this.add(new THREE.PlaneGeometry(w,h),color,x,y,z,0,ry);}
  build(){
    let n=0;for(const[g]of this.list)n+=g.attributes.position.count;
    const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),gl=new Float32Array(n),prt=new Float32Array(n);let o=0,anyPart=false;
    for(const[g,c,gs,pt]of this.list){const cnt=g.attributes.position.count;gl.fill(gs||0,o,o+cnt);if(pt){prt.fill(pt,o,o+cnt);anyPart=true;}
      pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);
      if(c===null){col.set(g.attributes.color.array,o*3);if(g.attributes.aGloss)gl.set(g.attributes.aGloss.array,o);}else for(let i=0;i<cnt;i++){col[(o+i)*3]=c.r;col[(o+i)*3+1]=c.g;col[(o+i)*3+2]=c.b;}
      o+=cnt;g.dispose();}
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));
    geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setAttribute('aGloss',new THREE.BufferAttribute(gl,1));if(anyPart)geo.setAttribute('aPart',new THREE.BufferAttribute(prt,1));
    geo.computeBoundingSphere();return geo;}
}
const GLASS='#7fb6cf',GLASS2='#ffe3a0',DARK='#2b2f36';
// windows and glass curtain walls are shiny; everything else is matte unless a model says otherwise
const GLASSY=new Set(['#7fb6cf','#8fd3ec','#a9e1f1','#8fb3c7','#bfe9ff','#9fd3ec','#cfe8f5','#7fb6d6','#a8d4e6','#57d1ff','#90caf9','#e3f2fd','#a9d8ee','#9fb6c8','#5f9fd0','#4d8f93','#7d8fb3','#3f6f9a',
  '#6f9fc4','#5f8aa6','#6d9bc3','#4e7fa1','#7fb3d5','#4f7ea8','#5c7f99','#5d9c8f','#7a8fb8','#4b5a66','#2e5266','#a9cde0','#cfe6f2','#9cc3d5','#d8eaf3','#bfe2f2','#a7c7d9','#8ab4cc','#b3d4e6']);
function glossOf(c,d){const s=typeof c==='string'?c.toLowerCase():'';return GLASSY.has(s)?1:(d||0);}
const VEHICLES=new Set(['car','taxi','cab','bus','dbus','fire','garbage','icecream','speedboat','sailboat','tug','watertaxi','tourboat','yacht']);
function wheels(p,xs,z,r=4){for(const x of xs)for(const s of[-1,1])p.add(new THREE.CylinderGeometry(r,r,3,8),DARK,x,r,s*z,Math.PI/2);}
const BUILD={
  cone(p){p.box(10,1.5,10,'#545968');p.cyl(.6,4,12,10,'#fc7d37',0,1.5);p.cyl(2.3,3.1,2.2,10,'#fff6ea',0,6);},
  hydrant(p){p.cyl(4.5,4.5,1.5,10,'#a52535');p.cyl(3.4,3.8,9,10,'#d63a4a',0,1.5);p.box(11,2.6,2.6,'#b02c3b',0,6);
    p.add(new THREE.SphereGeometry(3.6,10,6,0,TAU,0,Math.PI/2),'#e84656',0,10.5);p.cyl(.8,.8,2,6,'#ff8991',0,13.5);},
  trash(p){p.cyl(5.5,4.8,13,12,'#377974');p.cyl(6.6,6.6,2,12,'#548c80',0,13);p.box(4,1.5,1.5,'#2f6862',0,15);},
  ball(p,v){p.ball(5,'#f4f4f2',0,5,0,2);for(const[x,y,z]of[[0,1,0],[.9,.3,.3],[-.55,.4,.75],[-.45,.3,-.85],[.6,-.5,-.6],[-.9,-.4,0],[.2,-.3,.95]]){const l=Math.hypot(x,y,z);p.ball(1.6,'#2a2a2a',x/l*4.1,5+y/l*4.1,z/l*4.1,0);}},
  duck(p){p.ball(5.5,'#8a6e52',0,5,0,1,1.35,.75,.9);p.ball(4.6,'#a08466',-4,5.6,0,1,1,.6,.9);p.ball(3.1,'#1f5e3a',5.4,9.6,0,1);p.box(2.8,1.1,2,'#e0a33a',8.4,9.1);
    p.box(3,1,5.6,'#ffffff',4,7.2,0);p.box(.7,.7,.7,'#111111',6.6,10.4,1.8);p.box(.7,.7,.7,'#111111',6.6,10.4,-1.8);p.box(5,1.2,3,'#3b5f8a',-1,7.6,4.6);p.box(5,1.2,3,'#3b5f8a',-1,7.6,-4.6);},
  mailbox(p){p.box(2,11,2,'#6d7986');p.box(8,7,11,'#3978d3',0,10);p.box(8.2,1.2,11.2,'#2459a1',0,13.4);p.box(.8,6,.8,'#d84955',4.6,12,3);p.box(.6,2.2,3,'#f05f6d',4.6,16,4.4);},
  lamp(p){p.cyl(2.2,2.8,3,8,'#4c5761');p.cyl(.9,.9,40,6,'#515e69',0,3);p.ball(3.4,'#fff1b8',0,45,0,0);p.add(new THREE.ConeGeometry(4.4,3,8),'#4c5761',0,48.5);},
  bench(p){p.box(28,1.6,8,'#c48a55',0,4.5);p.box(28,5,1.4,'#b47b48',0,6.5,-3.6);for(const x of[-11,11])for(const z of[-2.8,2.8])p.box(1.5,4.5,1.5,'#626b74',x,0,z);},
  bush(p,v){const G=[['#3e6e33','#4d7f3b','#5b8c45'],['#47763a','#578643','#668f4c']][v];[[0,7,0,7.5],[-6,5,2,6],[6,5,-2,6],[2,8,5,5.5],[-3,9,-4,5.5]].forEach(([x,y,z,r],i)=>p.add(new THREE.SphereGeometry(r,12,9),G[i%3],x,y,z,0,0,0,1,.85,1));},
  tree(p,v){const tr='#5a4632';p.cyl(1.6,2.8,16,8,tr);p.add(new THREE.CylinderGeometry(.7,1.2,10,6),tr,3,17,1,0,0,-.7);p.add(new THREE.CylinderGeometry(.7,1.2,9,6),tr,-3,16,-1,0,0,.7);
    if(v<2){const G=[['#3d6b2f','#4c7d36','#5c8f40','#2f5826'],['#46703a','#56813f','#679448','#355c2d']][v],L=[[0,25,0,11],[6,22,3,8],[-6,22,-3,8.5],[2,31,-4,8],[-4,30,4,7.5],[5,28,-6,6.5],[-2,19,6,7]];
      L.forEach(([x,y,z,r],i)=>p.add(new THREE.SphereGeometry(r,14,10),G[i%4],x,y,z,0,0,0,1,.88,1));}
    else{const c=['#2b5435','#355f3c'][v-2];for(let i=0;i<5;i++)p.add(new THREE.ConeGeometry(13-i*2.2,10,10),shade(c,i*.05),0,14+i*6);}},
  car(p,v){const c=CAR_COLS[v];wheels(p,[-11.5,11.5],8.6);p.box(38,8,19,c,0,3);p.box(1,2.6,19.4,DARK,19.2,3.4);p.box(1,2.6,19.4,DARK,-19.2,3.4);
    p.box(18,6.5,16.5,GLASS,-2,11);p.box(17,1.8,17.4,shade(c,.12),-2.5,17.3);p.box(1.2,2,3,'#fff2a8',19,7,6);p.box(1.2,2,3,'#fff2a8',19,7,-6);
    p.box(1.2,2,3,'#ff6b6b',-19,7,6);p.box(1.2,2,3,'#ff6b6b',-19,7,-6);},
  bus(p){wheels(p,[-21,21],10.6);p.box(64,15,24,'#f9c854',0,3);p.box(58,6.5,24.6,GLASS,-1.5,10.5);p.box(64,2.2,24,'#fff2c9',0,18);
    p.box(.8,9,20,GLASS,32.1,8.5);p.box(64.4,1.5,24.4,'#e2a92b',0,7.5);p.box(1.2,2.2,3.4,'#fff2a8',32.3,5,8);p.box(1.2,2.2,3.4,'#fff2a8',32.3,5,-8);},
  house(p,v){const wall=WALLS[v],roof=ROOFS[v];
    p.box(73,2,63,'#aeb8bd');p.box(70,22,60,wall,0,1);
    const r=new THREE.ConeGeometry(Math.SQRT1_2,1,4);r.rotateY(Math.PI/4);p.add(r,roof,0,23+9,0,0,0,0,80,18,70);
    p.box(9,14,9,'#b97557',18,22,-12);p.box(11,2,11,'#774d4a',18,36,-12);
    p.box(11,15,1,'#946544',0,1,30.2);p.box(15,1.4,5,'#eee6ce',0,0,31.5);
    for(const x of[-22,22]){p.box(15,12,.6,'#f8faf0',x,8,30.1);p.box(12,9,1,'#91d6ef',x,9.5,30.3);p.box(16,1.6,3,'#a8774a',x,6.4,31);
      p.box(3,2,3,'#ff87b0',x-4,7.8,31.2);p.box(3,2,3,'#ffdf6f',x+4,7.8,31.2);}
    for(const s of[-1,1])for(const z of[-14,14])p.box(1,9,11,'#91d6ef',s*35.2,9.5,z);},
  shop(p,v){const c=SHOPS[v],w2=shade(c,-.2),top=shade(c,.15);
    p.box(96,40,80,w2);p.box(100,4,84,top,0,40);p.box(22,8,18,'#c9ced3',-22,44,-14);p.box(14,6,12,'#b9bec3',26,44,-18);
    p.box(80,17,1,'#84cddd',0,4,40.3);p.box(84,1.6,1.4,'#f9efe4',0,21,40.5);p.box(14,17,1.4,'#436f80',0,4,40.6);
    for(let i=0,x=-42;x<42;x+=12,i++)p.box(12,1.4,10,i%2?'#fff5e2':shade(c,-.05),x+6,25,44,0,.35);
    p.box(44,9,2,'#fff0ce',0,43,40);p.box(46,1.4,2.4,shade(c,-.3),0,42.4,40);
    for(let x=-36;x<=36;x+=18)p.box(11,8,1,'#cdeffa',x,29,40.2);
    for(const s of[-1,1])for(let z=-28;z<=28;z+=19){p.box(1,8,11,'#cdeffa',s*48.2,29,z);p.box(1,10,11,'#84cddd',s*48.2,8,z);}},
  tower(p,v){const c=TOWERS[v],H=TOWER_H[v],wall=shade(c,-.18),top=shade(c,.12);
    p.box(126,H,126,wall);p.box(132,3,132,top,0,H);p.box(128,4,128,shade(c,-.3),0,0);
    p.box(46,16,36,shade(c,.05),-10,H+3,-8);p.box(18,10,18,'#9aa3ad',34,H+3,26);p.cyl(1,1,26,6,'#6b7886',-10,H+19,-8);p.ball(2.6,'#e85e63',-10,H+46,-8,0);
    const rows=[];for(let y=14;y<H-10;y+=14)rows.push(y);
    let i=0;
    for(const y of rows)for(let x=-48;x<=48;x+=16){i++;
      p.plane(10,9,hash(i,v,1)>.78?GLASS2:'#a9e1f1',x,y+4.5,63.15);
      p.plane(10,9,hash(i,v,2)>.78?GLASS2:'#a9e1f1',63.15,y+4.5,x,Math.PI/2);
      p.plane(10,9,hash(i,v,3)>.8?GLASS2:'#93cde0',-63.15,y+4.5,x,-Math.PI/2);}
    for(const y of rows){p.box(127,1.6,127,shade(c,-.05),0,y-2.5);}
    p.box(26,20,2,'#48657a',0,0,63.4);p.box(20,16,2.2,'#8ed5e7',0,0,63.6);},
  fountain(p){p.cyl(35,36,6,24,'#d8cdb5');p.cyl(31,31,1,24,'#64b8d3',0,5.6);p.cyl(4,5.5,14,10,'#e3d8c0',0,5);
    p.cyl(12,7,3.5,16,'#e3d8c0',0,17);p.cyl(10.5,10.5,.6,16,'#a5ebef',0,20.1);p.add(new THREE.ConeGeometry(3,8,8),'#f4ffff',0,24.5);
    for(let a=0;a<TAU;a+=TAU/6)p.ball(1.6,'#e8fbff',Math.cos(a)*9,15+Math.sin(a*3),Math.sin(a)*9,0);},
};
const HP=Math.PI/2;
Object.assign(BUILD,{
  pigeon(p){p.ball(3,'#98a2b0',0,4.5,0,0,1.4,.9,1);p.ball(2,'#7d8796',3.4,7.2,0,0);p.box(1.8,.8,1,'#e8a33a',5.3,6.6);
    p.box(2.4,1.8,3.6,'#7fb48a',1.6,4.2);p.box(3.4,.8,3,'#6f7887',-4.6,4.4,0,0,0,.3);p.box(.6,3,.6,'#e06b5b',-.5,0,1);p.box(.6,3,.6,'#e06b5b',-.5,0,-1);
    p.box(.7,.7,.7,'#1d2733',4.3,7.6,1.4);p.box(.7,.7,.7,'#1d2733',4.3,7.6,-1.4);},
  flower(p,v){p.cyl(4,3,6,8,'#c9744a');p.cyl(4.4,4.4,1,8,'#a85d3a',0,5.5);p.ball(4,'#4caf50',0,9,0,0);
    const c=['#ff6fa8','#ffd23a','#b37bff'][v];for(const[a,b]of[[-2.2,-1],[2,1.4],[0,-2.4],[.4,1.8]])p.box(2.6,2.6,2.6,c,a,11.2,b,.5);},
  sign(p){p.cyl(.8,.8,29,6,'#9aa3ad');p.add(new THREE.CylinderGeometry(5.4,5.4,1,8),'#d93a3a',0,30,0,HP,Math.PI/8,0);
    p.box(6.8,1.5,1.2,'#ffffff',0,29.3,.3);},
  bike(p,v){const c=['#e74c3c','#3498db'][v];for(const x of[-7,7])p.add(new THREE.TorusGeometry(4,.7,5,14),'#2b2f36',x,4.6,0);
    p.box(14,1.2,1.2,c,0,7.4);p.box(1.2,6.5,1.2,c,-3,4,0,0,0,.4);p.box(1.2,7,1.2,c,5,4.5,0,0,0,-.3);
    p.box(4.4,1.2,2.6,'#333a40',-3.5,10.6);p.box(1,1,7.5,'#555c63',6.5,11.2);p.box(2,2,2,'#e8e8e8',7.4,7);},
  cat(p,v){const c=['#f4a340','#9aa0a8','#3a3a40'][v];p.box(10,5,5,c,0,3);for(const x of[-3.5,3.5])for(const z of[-1.6,1.6])p.box(1.4,3,1.4,c,x,0,z);
    p.box(5.5,5,5.5,c,6.5,5.5);p.add(new THREE.ConeGeometry(1.3,2.6,4),c,7,11.6,1.6);p.add(new THREE.ConeGeometry(1.3,2.6,4),c,7,11.6,-1.6);
    p.box(.9,.9,.9,'#3bd16f',9.3,8.2,1.3);p.box(.9,.9,.9,'#3bd16f',9.3,8.2,-1.3);p.box(.8,.6,1,'#ff8fa8',9.4,6.9,0);p.box(1.2,7,1.2,c,-6,6,0,0,0,-.4);},
  dog(p,v){const c=['#c8955c','#f2efe8','#4a3b33'][v],e=v===1?'#8a6a4a':shade(c,-.35);
    p.box(13,6,6,c,0,4);for(const x of[-4.5,4.5])for(const z of[-2,2])p.box(1.8,4.2,1.8,c,x,0,z);
    p.box(6.5,6,6,c,8,8);p.box(3.6,3,4,shade(c,.15),12.4,8.6);p.box(1.3,1.3,1.5,'#1d2733',14.2,10.6);
    p.box(2,4.5,1.2,e,7.4,9,3.5);p.box(2,4.5,1.2,e,7.4,9,-3.5);p.box(.9,.9,.9,'#1d2733',11.3,11.6,1.6);p.box(.9,.9,.9,'#1d2733',11.3,11.6,-1.6);
    p.box(1.2,6,1.2,c,-7,8,0,0,0,.6);p.box(1,1.2,6.4,'#e53935',5.3,9.5);},
  picnic(p){p.box(26,1.8,12,'#b5824f',0,7);p.box(10,.4,12.2,'#e8524a',0,8.8);p.box(26,1.4,4,'#a87445',0,4,8);p.box(26,1.4,4,'#a87445',0,4,-8);
    for(const x of[-10,10]){p.box(1.6,7,1.6,'#8b5e3c',x,0,3);p.box(1.6,7,1.6,'#8b5e3c',x,0,-3);p.box(1.6,1.4,18,'#8b5e3c',x,2.6,0);}},
  cart(p,v){const c=['#ff6b6b','#5ec8f2'][v];p.box(20,10,12,'#f7f3ea',0,4);p.box(20.4,3,12.4,c,0,10.5);
    for(const z of[-6.6,6.6])p.add(new THREE.CylinderGeometry(3.5,3.5,1.5,10),DARK,-5,3.5,z,HP);p.box(1.2,1.2,10,'#888',11.5,9);
    p.cyl(.6,.6,15,6,'#888',2,13.5);p.add(new THREE.ConeGeometry(13,5,8),c,2,30.5);p.ball(1.6,'#ffffff',2,33.4,0,0);
    for(const[x,z,cc]of[[-5,-3,'#ffd23a'],[0,2,'#ff8fb8'],[5,-2,'#8fe0a8']])p.ball(1.8,cc,x,14.6,z,0);},
  phone(p){p.box(13,30,13,'#d33a3a');p.box(13.8,3,13.8,'#b82e2e',0,30);p.box(9,3.5,.6,'#fff7e0',0,26,6.8);
    p.box(9,18,.6,'#bfe6f2',0,5,6.8);p.box(.6,18,9,'#bfe6f2',6.8,5,0);p.box(.6,18,9,'#bfe6f2',-6.8,5,0);},
  dumpster(p){for(const x of[-11,11])for(const z of[-6,6])p.add(new THREE.CylinderGeometry(1.8,1.8,1.4,8),DARK,x,1.8,z,HP);
    p.box(28,12,16,'#2e7d5b',0,2.5);p.box(29,2,17,'#24664a',0,14.5,0,0,-.12);p.box(26,1.2,.6,'#e8e8e8',0,9,8.1);},
  swings(p,v){const c=['#3fa9f5','#ff7a59'][v];for(const x of[-18,18])for(const z of[-1,1])p.box(2,27,2,c,x,-.5,z*6.5,0,-z*.24);
    p.add(new THREE.CylinderGeometry(1.3,1.3,40,8),c,0,25.5,0,0,0,HP);
    for(const x of[-8,8]){p.box(.5,16,.5,'#666',x,9,-2);p.box(.5,16,.5,'#666',x,9,2);p.box(6,1,5,x<0?'#f2c14e':'#9be06f',x,8,0);}},
  slide(p,v){const c=['#ffb347','#7ed957'][v];for(const z of[-4,4])p.box(1.2,20,1.2,'#9aa3ad',-14,0,z);for(const y of[3,7,11,15])p.box(1,.8,8,'#9aa3ad',-14,y);
    p.box(8,1.5,10,c,-11,19);p.box(29,1.4,9,c,4,9,0,0,0,-.62);for(const z of[-4.8,4.8])p.box(29,2.4,1,shade(c,-.2),4,9.6,z,0,0,-.62);},
  icecream(p){wheels(p,[-14,14],10);p.box(44,10,22,'#ffffff',0,3);p.box(30,14,22,'#ffffff',-6,13);p.box(44.4,2.4,22.4,'#ff8fb8',0,8);
    p.box(14,8,21,GLASS,15,13);p.box(.8,7,12,'#5ec8f2',-6,15,11.2);p.box(30.4,1.6,22.4,'#ff8fb8',-6,26);
    p.add(new THREE.ConeGeometry(3.2,9,8),'#e3a35a',-6,31.5,0,Math.PI);p.ball(4.2,'#ffb6d0',-6,36.5,0,1);
    p.box(1.2,2,3,'#fff2a8',22,6,7);p.box(1.2,2,3,'#fff2a8',22,6,-7);},
  garbage(p){wheels(p,[-16,16],10.5);p.box(16,15,22,'#2e8b57',18,3);p.box(1,7,18,GLASS,26.1,10);p.box(36,19,24,'#3aa76d',-8,3);
    p.box(36.4,2,24.4,'#2b7a4f',-8,14);p.box(1,14,18,'#2b7a4f',-26.4,6);p.box(1.2,2,3,'#fff2a8',26.2,5,7);p.box(1.2,2,3,'#fff2a8',26.2,5,-7);},
  fire(p){wheels(p,[-19,-8,19],10.5);p.box(60,13,24,'#e53935',0,3);p.box(60.4,1.6,24.4,'#ffffff',0,9);p.box(18,11,24,'#e53935',20,16);
    p.box(1,7,20,GLASS,29.2,18);p.box(4,7,23,GLASS,23,18);for(const x of[-30,10])p.box(2,7.5,6,'#9aa3ad',x,16);
    p.box(46,1.5,6,'#e0e0e0',-9,23.5);for(let x=-30;x<=12;x+=6)p.box(1,1.6,8,'#bdbdbd',x,23.6);
    p.box(6,2,14,'#4fc3f7',20,27);p.box(6.4,2.2,3,'#ff5252',20,27,5);p.box(6.4,2.2,3,'#ff5252',20,27,-5);
    p.box(1.2,2,3,'#fff2a8',29.4,6,7);p.box(1.2,2,3,'#fff2a8',29.4,6,-7);},
  carousel(p){p.cyl(40,40,4,28,'#f2e3c6');p.cyl(36,36,1,28,'#e8b4c8',0,4);p.cyl(5,5,34,12,'#ffd27a',0,4);
    p.cyl(44,44,3,24,'#ffd27a',0,37);p.add(new THREE.ConeGeometry(44,16,24),'#ff6f91',0,48);p.ball(4,'#fff2a8',0,57.5,0,1);
    for(let i=0;i<12;i++){const a=i*TAU/12;p.ball(1.6,i%2?'#fff2a8':'#8ecdf0',Math.cos(a)*44,38.5,Math.sin(a)*44,0);}
    const hc=['#ffffff','#8ecdf0','#ffb3c7','#c8e68a'];
    for(let i=0;i<8;i++){const a=i*TAU/8,x=Math.cos(a)*27,z=Math.sin(a)*27,y=12+(i%2)*5;
      p.cyl(.7,.7,32,6,'#f5d76e',x,5,z);p.box(11,5,4,hc[i%4],x,y,z,-a+HP);
      p.box(3.6,5,3.6,hc[i%4],x+Math.cos(a+HP)*5.5,y+3.5,z+Math.sin(a+HP)*5.5,-a+HP);}},
  ferris(p){const cy=74,R=56;p.box(124,4,54,'#c9c3b8');p.box(26,14,18,'#ff8fb8',0,4,20);p.box(27,2,19,'#fff2a8',0,18,20);
    const L=Math.hypot(42,cy-4),ang=Math.atan2(42,cy-4);
    for(const z of[-15,15]){p.add(new THREE.BoxGeometry(3.4,L,3.4),'#8a96a3',-21,(cy+4)/2,z,0,0,-ang);p.add(new THREE.BoxGeometry(3.4,L,3.4),'#8a96a3',21,(cy+4)/2,z,0,0,ang);}
    p.add(new THREE.CylinderGeometry(3,3,34,10),'#6b7480',0,cy,0,HP);
    for(const z of[-8,8]){p.add(new THREE.TorusGeometry(R,1.8,6,48),'#ff6f91',0,cy,z);p.add(new THREE.TorusGeometry(R*.55,1.1,5,32),'#ffd27a',0,cy,z);
      for(let i=0;i<12;i++){const a=i*TAU/12;p.add(new THREE.BoxGeometry(1.2,R,1.2),'#ffd27a',Math.cos(a)*R/2,cy+Math.sin(a)*R/2,z,0,0,a-HP);}}
    const cc=['#ff6f91','#5ec8f2','#ffd23a','#7ed957','#b37bff'];
    for(let i=0;i<10;i++){const a=i*TAU/10+.3,x=Math.cos(a)*R,y=cy+Math.sin(a)*R;
      p.box(1,6,1,'#6b7480',x,y-6,0);p.box(10,9,12,cc[i%5],x,y-15);p.box(11,1.6,13,'#ffffff',x,y-6.4);}},
});
function prismGeo(w,h,d){const a=[-w/2,0,d/2],b=[w/2,0,d/2],c=[0,h,d/2],A=[-w/2,0,-d/2],B=[w/2,0,-d/2],C=[0,h,-d/2];
  const t=[a,b,c, B,A,C, a,c,C, a,C,A, b,B,C, b,C,c];const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(t.flat(),3));g.computeVertexNormals();return g;}
Object.assign(BUILD,{
  rowhouse(p,v){const wall=['#e57373','#64b5f6','#ffd54f','#81c784','#ba68c8','#ffb74d','#f2efe9','#4db6ac'][v],roof=['#5d4037','#455a64','#6d4c41','#37474f'][v%4];
    p.box(26,28,44,wall);p.box(26.6,1.6,44.6,'#ffffff',0,28);p.add(prismGeo(29,12,47),roof,0,29.6);p.add(prismGeo(20,8,.6),shade(wall,-.12),0,30.6,22.2);
    p.box(5,5,.8,'#fff3c4',0,32.2,22.6);p.box(7,13,1,'#5d4037',-6,2,22.3);p.box(10,2,5,'#cfd8dc',-6,0,24.2);p.box(10,1.2,4,'#cfd8dc',-6,2,23);
    p.box(7,7,1,'#a9e1f1',6,6,22.3);for(const x of[-6,6]){p.box(7,8,1,'#a9e1f1',x,17,22.3);p.box(8.6,1.2,1.6,'#ffffff',x,16,22.6);}
    p.box(4,9,4,shade(roof,.15),8,33,-12);p.box(1,8,9,'#a9e1f1',13.2,17,-8);p.box(1,8,9,'#a9e1f1',-13.2,17,-8);},
  diner(p,v){const st=['#ff4d6d','#3fa9f5','#2fbf71'][v];
    p.box(86,2,62,'#aeb8bd');p.box(84,22,58,'#e9eef2',0,1);p.box(84.4,4,58.4,st,0,13);p.box(84.4,2,58.4,st,0,5);
    p.box(88,3,62,'#cfd8dc',0,23);p.box(80,10,1,'#9fdcf0',0,8,29.2);for(let x=-36;x<=36;x+=12)p.box(1.2,10,1.4,'#cfd8dc',x,8,29.4);
    p.box(12,16,1.4,'#7a5c4a',30,1,29.6);p.box(2,14,2,'#9aa3ad',-24,26,22);p.add(new THREE.CylinderGeometry(9,9,3,20),st,-24,44,22,HP);
    p.add(new THREE.CylinderGeometry(7,7,3.4,20),'#fff7e0',-24,44,22,HP);p.box(16,8,14,'#b0bec5',20,26,-12);},
  gas(p){p.box(112,1,92,'#c7ccd1');p.box(40,26,30,'#f1f3f5',30,1,-26);p.box(41,4,31,'#e53935',30,27,-26);p.box(30,12,1,'#9fdcf0',30,6,-10.5);
    for(const x of[-44,-6])for(const z of[-6,30])p.cyl(2,2,26,8,'#e0e0e0',x,1,z);
    p.box(56,3,50,'#ffffff',-25,27,12);p.box(57,3,51,'#e53935',-25,24.5,12);
    for(const x of[-34,-16]){p.box(5,1,16,'#9aa3ad',x,1,12);p.box(5,12,5,'#e53935',x,2,12);p.box(4.4,4,.6,'#1d2733',x,9,14.6);}
    p.box(2,30,2,'#9aa3ad',48,1,40);p.box(14,12,3,'#ffd23a',48,31,40);p.box(10,3,3.4,'#e53935',48,37,40);},
  apartment(p,v){const c=['#b5654a','#c98b5e','#8f9fb0'][v],H=APT_H[v],trim='#f2ebe0';
    p.box(96,H,76,c);p.box(100,4,80,trim,0,H);p.box(98,3,78,shade(c,-.2),0,0);
    p.cyl(7,7,10,10,'#9a7b5c',-26,H+4,-18);p.add(new THREE.ConeGeometry(8,6,10),'#7a5c44',-26,H+17,-18);for(const x of[-31,-21])p.box(1.2,4,1.2,'#7a5c44',x,H,-18);
    p.box(14,18,2,'#5d4037',0,1,38.2);p.box(18,2,5,trim,0,19,40);
    let i=0;for(let y=24;y<H-8;y+=16)for(let x=-36;x<=36;x+=18){i++;if(Math.abs(x)<10&&y<30)continue;
      p.box(11,9,1,hash(i,v,4)>.75?'#ffe3a0':'#a9e1f1',x,y,38.2);p.box(13,1.4,1.6,trim,x,y-1.4,38.4);
      if((i+v)%3===0){p.box(14,1.4,6,'#d7ccc8',x,y-3,41);p.box(14,4,.6,'#8d6e63',x,y-2,43.8);}}
    for(const s of[-1,1])for(let y=24;y<H-8;y+=16)for(let z=-24;z<=24;z+=16)p.box(1,9,10,'#a9e1f1',s*48.2,y,z);},
  firestation(p){const c='#b03a2e',H=40;p.box(104,2,86,'#aeb8bd');p.box(100,H,70,c,0,1,-6);p.box(104,4,74,'#e0d6cc',0,H+1,-6);
    for(const x of[-30,0,30]){p.box(24,26,1,'#e8e8e8',x,1,29.2);for(let y=6;y<26;y+=5)p.box(24,.8,1.3,'#b0b0b0',x,y,29.4);}
    for(let x=-40;x<=40;x+=20)p.box(10,7,1,'#a9e1f1',x,30,29.2);p.box(30,6,1.4,'#fff3d6',0,H-3,29.6);
    p.box(20,62,20,c,40,1,-28);p.box(23,4,23,'#e0d6cc',40,63,-28);p.add(new THREE.ConeGeometry(15,10,4),'#7b2a22',40,72,-28,0,Math.PI/4);
    p.box(1,1,30,'#bdbdbd',0,0,44);},
  school(p){const c='#c8553d',trim='#f4ede1';
    p.box(124,32,62,c,0,0,-14);p.box(128,4,66,trim,0,32,-14);p.box(124,3,62,shade(c,-.2),0,0,-14);
    p.box(30,40,16,shade(c,.08),0,0,22);p.add(new THREE.ConeGeometry(20,12,4),'#6d3a2a',0,46,22,0,Math.PI/4,0,1.1,1,.6);
    p.box(14,18,1.4,'#6d4c41',0,1,30.2);p.add(new THREE.CylinderGeometry(5,5,1,20),'#fff8e1',0,32,30.4,HP);p.box(.6,4,.6,'#333',0,31,31);
    for(const x of[-50,-38,-26,26,38,50])for(const y of[8,21]){p.box(9,8,1,'#a9e1f1',x,y,17.2);p.box(10,1.2,1.6,trim,x,y-1.2,17.4);}
    p.box(10,14,10,trim,-36,36,-24);p.add(new THREE.ConeGeometry(8,10,4),'#6d3a2a',-36,55,-24,0,Math.PI/4);p.ball(2.4,'#ffd23a',-36,45,-18.6,0);
    p.cyl(.8,.8,52,6,'#cfd8dc',56,0,34);p.box(14,9,.6,'#3fa9f5',63.5,42,34);p.box(14,3,.7,'#e53935',63.5,45,34.1);
    for(const s of[-1,1])for(const z of[-34,-18,-2])p.box(1,8,10,'#a9e1f1',s*62.2,14,z);},
  office(p,v){const c=['#5fa8d3','#62c3b5','#8aa1d6'][v],H=OFFICE_H[v],fin=shade(c,-.35);
    p.box(112,H,112,shade(c,.1));p.box(116,4,116,'#d9dee3',0,0);
    for(let y=10;y<H;y+=12)p.box(113,1.6,113,shade(c,-.25),0,y);
    for(let x=-48;x<=48;x+=16){p.box(1.6,H,1.2,fin,x,0,56.4);p.box(1.2,H,1.6,fin,56.4,0,x);p.box(1.2,H,1.6,fin,-56.4,0,x);}
    p.box(96,10,96,shade(c,-.3),0,H);p.box(70,14,70,'#dfe6ec',0,H+10);p.cyl(1.2,1.2,30,6,'#9aa3ad',0,H+24);p.ball(2.6,'#ff5252',0,H+55,0,0);
    p.box(30,22,2,'#2f4a5c',0,0,57);p.box(26,18,2.2,'#bfe8f5',0,0,57.2);},
});
Object.assign(BUILD,{
  person(p,v){const shirt=['#e53935','#1e88e5','#43a047','#fdd835','#8e24aa','#fb8c00','#00acc1','#ec407a'][v],skin=['#f1c27d','#c68642','#8d5524','#ffdbac','#e0ac69'][v%5],
      pants=['#37474f','#3e2723','#1a237e','#455a64'][v%4],hair=['#3e2723','#212121','#f9a825','#6d4c41','#b71c1c'][v%5];
    p.box(1.8,6.5,1.8,pants,0,0,-1.1);p.box(1.8,6.5,1.8,pants,0,0,1.1);p.box(3.2,6.4,4.8,shirt,0,6.4);
    p.box(1.4,5.2,1.3,shirt,0,7.2,3);p.box(1.4,5.2,1.3,shirt,0,7.2,-3);p.ball(2.2,skin,0,15.1,0,1);p.ball(2.3,hair,-.5,16.1,0,1,1,.55,1);
    p.box(.5,.5,.5,'#1d2733',2,15.4,.8);p.box(.5,.5,.5,'#1d2733',2,15.4,-.8);},
  median(p){p.box(60,2.6,10,'#cfc8b6');p.box(57,1.2,7.6,'#79c068',0,2.6);
    for(const x of[-21,-7,7,21])p.ball(3.4,x%2?'#3f9a4d':'#4caf50',x,5.6,0,0);
    for(const x of[-14,0,14])p.box(1.6,1.6,1.6,x?'#ff87b0':'#ffe381',x,3.8,1.6);},
  rocket(p){p.box(56,8,56,'#b9b2a3');p.box(48,4,48,'#d6d0c2',0,8);p.cyl(14,14,92,16,'#f4f4f4',0,12);p.add(new THREE.ConeGeometry(14,36,16),'#e53935',0,122);
    p.cyl(14.4,14.4,6,16,'#e53935',0,40);p.add(new THREE.CylinderGeometry(5.5,5.5,1.2,16),'#4fc3f7',0,82,13.6,HP);p.add(new THREE.CylinderGeometry(6.4,6.4,.8,16),'#9aa3ad',0,82,13.2,HP);
    for(let a=0;a<3;a++){const r=a*TAU/3;p.box(3,26,16,'#e53935',Math.cos(r)*17,12,Math.sin(r)*17,-r);}
    p.add(new THREE.ConeGeometry(10,16,12),'#ffb300',0,4,0,Math.PI);},
  duckstatue(p){p.cyl(40,42,8,24,'#b9b2a3');p.ball(1,'#ffd23a',0,36,0,2,36,26,30);p.ball(1,'#ffdf5e',-6,46,0,1,22,10,24);
    p.ball(21,'#ffd23a',20,68,0,2);p.add(new THREE.ConeGeometry(9,20,10),'#fb8c00',44,63,0,0,0,-HP);
    for(const z of[-9,9]){p.ball(4.2,'#ffffff',34,74,z,1);p.ball(2.4,'#1d2733',37.5,74.5,z*1.05,1);}
    p.add(new THREE.ConeGeometry(10,22,8),'#ffd23a',-38,50,0,0,0,HP*1.4);},
  bean(p){const g=new THREE.SphereGeometry(1,96,48),a=g.attributes.position;
    for(let i=0;i<a.count;i++){let x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      if(y<0){y*=1-1.42*Math.exp(-Math.pow(x/.42,2));if(Math.abs(x)>.4)y=Math.max(y,-.86);}        // the omphalos: a tunnel-like hollow under the middle
      y+=.06*Math.sin(x*2.2)*(y>0?1:0);a.setXYZ(i,x*64,y*29,z*41*(1-.06*x*x));}
    g.computeVertexNormals();p.add(g,'#dfe4e8',0,25,0);},
  dino(p){const g='#58b368',dk='#3f8f50';
    for(const x of[-10,14])for(const z of[-11,11])p.box(14,34,12,dk,x,0,z);
    p.box(64,36,32,g,0,30);p.box(30,14,26,shade(g,.15),2,24);
    p.box(26,26,22,g,32,52);p.box(32,22,26,g,46,76);p.box(26,7,22,'#f2e7d5',50,73);
    for(let i=0;i<5;i++)p.box(3,4,1.4,'#ffffff',38+i*5,73,12);for(const z of[-10,10]){p.ball(3.4,'#ffffff',58,90,z,1);p.ball(1.8,'#1d2733',60.5,90.5,z*1.05,0);}
    p.box(8,12,6,g,28,48,15);p.box(8,12,6,g,28,48,-15);
    let w=28,h=24,x=-32;for(let i=0;i<5;i++){p.box(18,h,w,g,x,40-i*5);x-=16;w*=.75;h*=.72;}
    for(let i=0;i<7;i++)p.add(new THREE.ConeGeometry(4,9,4),'#ff8f00',36-i*12,70-Math.max(0,i-3)*6+(i<2?14:0));},
  supertall(p,v){const c=['#6fb7e0','#8fa3cf'][v],H=SUPER_H[v],fin=shade(c,-.35);
    p.box(124,H,124,shade(c,.08));p.box(132,6,132,'#d9dee3');
    for(let y=12;y<H;y+=14)p.box(125,1.8,125,shade(c,-.22),0,y);
    for(let x=-50;x<=50;x+=20){p.box(2,H,1.4,fin,x,0,62.4);p.box(1.4,H,2,fin,62.4,0,x);p.box(1.4,H,2,fin,-62.4,0,x);}
    p.box(96,60,96,shade(c,-.05),0,H);for(let y=H+12;y<H+60;y+=14)p.box(97,1.6,97,shade(c,-.25),0,y);
    p.box(64,44,64,shade(c,.12),0,H+60);p.box(68,4,68,'#d9dee3',0,H+104);
    p.cyl(4,1.2,86,8,'#cfd8dc',0,H+108);p.ball(4,'#ff5252',0,H+196,0,1);
    p.box(36,30,2,'#2f4a5c',0,0,63);p.box(30,24,2.2,'#bfe8f5',0,0,63.2);},
  robot(p){const m='#9aa7b4',dk='#5b6773',ac='#ff7043';
    p.box(110,10,84,'#b9b2a3');
    for(const z of[-20,20]){p.box(30,16,36,dk,0,10,z);p.box(26,90,28,m,0,26,z);p.box(30,14,32,ac,0,64,z);}
    p.box(80,30,70,dk,0,116);p.box(90,96,76,m,0,146);p.box(60,40,4,'#cfd8dc',0,176,38.5);
    for(const[x,c]of[[-16,'#4fc3f7'],[0,'#ffd23a'],[16,'#ff5252']])p.ball(6,c,x,196,40,1);
    for(const z of[-50,50]){p.ball(16,dk,0,232,z,1);p.box(22,80,22,m,0,160,z*1.12,0,z>0?-.15:.15);p.box(28,24,28,ac,0,150,z*1.2);}
    p.box(56,10,50,dk,0,242);p.box(64,52,58,m,0,252);p.box(50,14,1.6,'#263238',0,272,29.5);
    for(const z of[-12,12])p.ball(6,'#ffeb3b',0,279,29.5+0*z,1);
    p.ball(6,'#ffeb3b',-14,279,30,1);p.ball(6,'#ffeb3b',14,279,30,1);p.box(30,3,1.6,'#90a4ae',0,262,29.6);
    p.cyl(1.6,1.6,30,6,'#cfd8dc',0,304);p.ball(5,'#ff5252',0,336,0,1);
    for(const z of[-33,33])p.box(6,16,10,ac,0,262,z);},
  stadium(p){const R=128,seg=28;p.box(286,1.4,286,'#d9d6cf');
    for(let i=0;i<seg;i++){const a=i/seg*TAU,x=Math.cos(a),z=Math.sin(a);
      p.box(32,52,16,'#e3e6ea',x*R,0,z*R,-a+HP);p.box(32,6,17,i%2?'#1e88e5':'#e53935',x*R,46,z*R,-a+HP);
      p.box(30,12,26,i%2?'#ef5350':'#42a5f5',x*(R-18),26,z*(R-18),-a+HP,0,0);p.box(30,10,22,i%2?'#ffca28':'#66bb6a',x*(R-36),14,z*(R-36),-a+HP);}
    p.box(170,2,110,'#4caf50',0,1.4);for(let x=-70;x<=70;x+=28)p.box(14,.4,110,'#5cbf60',x,3.4);
    p.box(170,.6,1.6,'#ffffff',0,3.6,-54);p.box(170,.6,1.6,'#ffffff',0,3.6,54);p.box(1.6,.6,110,'#ffffff',0,3.6);
    p.add(new THREE.TorusGeometry(14,.8,4,24),'#ffffff',0,3.8,0,HP);
    for(const[x,z]of[[-120,-120],[120,-120],[-120,120],[120,120]]){p.cyl(2.4,3,80,8,'#90a4ae',x,0,z);p.box(26,12,4,'#fff59d',x,80,z,Math.atan2(x,z));}
    p.box(70,20,4,'#263238',0,56,-140);p.box(64,14,4.4,'#4fc3f7',0,59,-140);},
});
// square tower that narrows from bottom side b to top side t
function sqf(p,b,t,h,c,y){p.add(new THREE.CylinderGeometry(t*Math.SQRT1_2,b*Math.SQRT1_2,h,4),c,0,y+h/2,0,0,Math.PI/4);}
Object.assign(BUILD,{
  /* ---------- Chicago ---------- */
  willis(p){const k='#262a31',b='#3d4753',H=440;p.box(130,3,130,'#c9c5bd');
    const hs=[[.5,.9,.62],[.73,1,1],[.5,.73,.88]];
    for(let a=0;a<3;a++)for(let c=0;c<3;c++){const h=H*hs[a][c],x=(c-1)*38,z=(a-1)*38;p.box(38,h,38,k,x,3,z);
      for(let y=18;y<h-4;y+=18)p.box(38.6,1.4,38.6,b,x,3+y,z);}
    for(const x of[0,38])p.cyl(1.8,1.2,112,6,'#e8e8e8',x,3+H,0);},
  hancock(p){const k='#23262b',H=380;p.box(110,3,110,'#c9c5bd');sqf(p,96,62,H,k,3);
    for(let y=24;y<H;y+=24){const sd=96-34*(y/H)+1.2;sqf(p,sd,sd-.2,1.6,'#4a525c',3+y);}
    for(let i=0;i<5;i++){const y0=i*76,sm=96-34*((y0+38)/H),len=Math.hypot(sm,76),ang=Math.atan2(sm,76);
      for(const sgn of[-1,1]){p.add(new THREE.BoxGeometry(2.6,len,1.4),'#4a525c',0,3+y0+38,sm/2+.9,0,0,sgn*ang);
        p.add(new THREE.BoxGeometry(1.4,len,2.6),'#4a525c',sm/2+.9,3+y0+38,0,sgn*ang,0,0);p.add(new THREE.BoxGeometry(1.4,len,2.6),'#4a525c',-sm/2-.9,3+y0+38,0,sgn*ang,0,0);}}
    sqf(p,62,58,10,'#3a4048',3+H);for(const x of[-12,12])p.cyl(1.8,1.2,96,6,'#e8e8e8',x,13+H,0);},
  buckingham(p){p.cyl(75,75,4,32,'#e8dcc4');p.cyl(70,70,1,32,'#64b8d3',0,4);
    p.cyl(36,40,12,24,'#e3d4b6',0,4);p.cyl(33,33,1,24,'#7cc8e0',0,16);p.cyl(18,22,10,20,'#e3d4b6',0,16);p.cyl(16,16,1,20,'#7cc8e0',0,26);
    p.cyl(8,10,10,16,'#e3d4b6',0,26);p.add(new THREE.ConeGeometry(5,18,10),'#f4ffff',0,45);
    for(let a=0;a<4;a++){const r=a*TAU/4+TAU/8;p.box(8,10,14,'#4f8f6a',Math.cos(r)*54,4,Math.sin(r)*54,-r);
      p.add(new THREE.ConeGeometry(2,14,6),'#e8fbff',Math.cos(r)*46,16,Math.sin(r)*46);}
    for(let a=0;a<12;a++){const r=a*TAU/12;p.ball(2,'#e8fbff',Math.cos(r)*30,20,Math.sin(r)*30,0);}},
  /* ---------- New York ---------- */
  empire(p){const c='#d9ccb2',d='#9e927c';p.box(116,4,116,'#c9c5bd');
    p.box(110,50,110,c,0,4);p.box(84,270,74,c,0,54);
    for(let x=-36;x<=36;x+=9)p.box(2.4,270,1,d,x,54,37.2);for(let z=-30;z<=30;z+=9){p.box(1,270,2.4,d,42.2,54,z);p.box(1,270,2.4,d,-42.2,54,z);}
    p.box(66,50,58,c,0,324);p.box(50,34,44,c,0,374);p.box(36,22,32,c,0,408);
    p.cyl(12,14,30,12,'#cfc4ad',0,430);p.cyl(6,9,28,10,'#e3dccb',0,460);p.cyl(2,1,62,6,'#bdbdbd',0,488);},
  chrysler(p){const c='#cfd3d8',sv='#eef1f5';p.box(96,4,96,'#c9c5bd');p.box(86,40,86,c,0,4);p.box(72,280,72,c,0,44);
    for(let y=60;y<320;y+=16)p.box(72.6,1.6,72.6,'#8c939b',0,y);
    let r=46,y=324;for(let i=0;i<6;i++){p.add(new THREE.CylinderGeometry(r*.8,r,18,4),sv,0,y+9,0,0,Math.PI/4);
      for(let a=0;a<4;a++){const ang=a*HP;p.box(r*.5,6,1.2,'#2f3b46',Math.sin(ang)*r*.64,y+6,Math.cos(ang)*r*.64,ang);}y+=18;r*=.78;}
    p.cyl(1.6,.4,70,6,sv,0,y);},
  liberty(p){const g='#6ec2ad',gd='#4f9e8b';
    p.add(new THREE.CylinderGeometry(48,48,10,8),'#c9bfa8',0,5,0);p.add(new THREE.CylinderGeometry(36,40,12,8),'#bdb39c',0,16,0);
    p.box(40,62,40,'#d6cdb8',0,22);p.box(44,6,44,'#c9bfa8',0,84);
    p.cyl(9,17,80,12,g,0,90);p.box(22,18,16,g,0,160);p.ball(9,g,0,186,0,1);
    for(let a=-3;a<=3;a++){const r=a*.38;p.add(new THREE.ConeGeometry(1.6,9,4),g,Math.sin(r)*9,197,-Math.abs(Math.sin(r))*2,0,0,-r*.7);}
    p.add(new THREE.BoxGeometry(6,44,6),g,12,192,0,0,0,-.18);p.cyl(3.4,2,8,8,'#d4a017',16,212);p.add(new THREE.ConeGeometry(4,10,8),'#ffb300',16,225);
    p.box(10,14,4,gd,-14,160,6,0,0,.3);},
  billboard(p,v){const c=['#ff1744','#2979ff','#00e676','#ffea00','#d500f9','#ff9100'][v];
    for(const x of[-14,14])p.cyl(1.4,1.4,30,6,'#78909c',x,0,0);p.box(42,24,3,'#263238',0,28);p.box(38,20,3.6,c,0,30);
    p.box(26,4,3.8,'#ffffff',-4,38);p.box(14,4,3.8,shade(c,.5),8,32);p.ball(3,'#ffffff',-13,33,1.9,0);},
  taxi(p){wheels(p,[-11.5,11.5],8.6);p.box(38,8,19,'#ffc107',0,3);p.box(38.4,1.4,19.4,'#212121',0,6.4);
    p.box(18,6.5,16.5,GLASS,-2,11);p.box(17,1.8,17.4,'#ffca28',-2.5,17.3);p.box(8,3,6,'#fff8e1',-2.5,19.1);
    p.box(1.2,2,3,'#fff2a8',19,7,6);p.box(1.2,2,3,'#fff2a8',19,7,-6);p.box(1.2,2,3,'#ff6b6b',-19,7,6);p.box(1.2,2,3,'#ff6b6b',-19,7,-6);},
  /* ---------- Washington DC ---------- */
  capitol(p){const w='#f4f1ea',sd='#ddd8cc';p.box(270,4,160,'#e0dbcf');
    p.box(260,46,90,w,0,4);p.box(262,6,92,sd,0,50);p.box(110,64,110,w,0,4);p.box(112,6,112,sd,0,68);
    for(let x=-44;x<=44;x+=11)p.cyl(2.6,2.6,48,8,'#ffffff',x,10,57);p.add(prismGeo(100,18,8),w,0,58,58);
    for(const sx of[-1,1])for(let x=40;x<=120;x+=12)p.cyl(2,2,40,6,'#ffffff',sx*x,6,46);
    p.cyl(40,42,30,24,w,0,74);for(let a=0;a<24;a++){const r=a*TAU/24;p.cyl(1.6,1.6,26,6,'#ffffff',Math.cos(r)*44,76,Math.sin(r)*44);}
    p.cyl(46,46,4,24,sd,0,102);p.add(new THREE.SphereGeometry(38,24,14,0,TAU,0,HP),w,0,106,0,0,0,0,1,1.25,1);
    p.cyl(7,8,18,12,w,0,152);p.add(new THREE.ConeGeometry(6,8,12),sd,0,174);p.ball(2.4,'#b0a08a',0,180,0,0);p.box(60,10,24,sd,0,0,72);},
  wamonument(p){p.cyl(60,60,2,32,'#c8e6a0');
    for(let a=0;a<24;a++){const r=a*TAU/24;p.cyl(.6,.6,24,4,'#e0e0e0',Math.cos(r)*52,2,Math.sin(r)*52);p.box(6,4,.4,['#e53935','#ffffff','#1e88e5'][a%3],Math.cos(r)*52+3,22,Math.sin(r)*52);}
    p.box(44,4,44,'#e8e4da',0,2);sqf(p,40,28,340,'#f2efe6',6);p.add(new THREE.ConeGeometry(28*Math.SQRT1_2,30,4),'#e8e4da',0,361,0,0,Math.PI/4);
    for(let y=60;y<340;y+=70){const sd=40-12*(y/340)+.6;sqf(p,sd,sd-.2,1.2,'#e3dfd3',6+y);}},
  lincoln(p){const m='#f1ede4',sd='#dcd6c8';p.box(150,10,100,sd);p.box(70,6,24,sd,0,0,58);p.box(54,4,16,sd,0,6,58);
    p.box(126,48,76,m,0,10);for(let x=-56;x<=56;x+=11.2){p.cyl(2.8,3.1,46,10,'#ffffff',x,10,40);p.cyl(2.8,3.1,46,10,'#ffffff',x,10,-40);}
    for(let z=-28;z<=28;z+=14){p.cyl(2.8,3.1,46,10,'#ffffff',64,10,z);p.cyl(2.8,3.1,46,10,'#ffffff',-64,10,z);}
    p.box(136,8,86,m,0,56);p.box(116,8,66,sd,0,64);p.box(40,30,1,'#cfc8b8',0,12,38.6);},
  whitehouse(p){const w='#f7f7f2',sd='#e2e2da';p.box(150,2,96,'#9ed37e');
    p.box(110,40,56,w,0,2);p.box(150,24,46,w,0,2);p.box(112,4,58,sd,0,42);
    for(let x=-48;x<=48;x+=12)for(const y of[12,28])p.box(6,8,.8,'#b9dff0',x,y,28.3);
    p.cyl(22,22,36,16,w,0,2,28);for(let a=0;a<7;a++){const r=a*Math.PI/6;p.cyl(1.6,1.6,34,8,'#ffffff',Math.cos(r)*24,2,28+Math.sin(r)*24);}
    p.cyl(24,24,3,16,sd,0,38,28);p.box(36,24,14,w,0,2,-34);p.add(prismGeo(30,10,6),w,0,26,-40);
    p.cyl(.6,.6,22,6,'#cfd8dc',0,44);for(let k=0;k<3;k++)p.box(10,1.4,.5,k%2?'#ffffff':'#e53935',5,58+k*1.4,0);p.box(4,4.2,.6,'#1e3a8a',2,59.2,.1);},
  /* ---------- London ---------- */
  bigben(p){const c='#d9c08b',d='#b99a5e';p.box(64,6,64,'#c9bfa8');p.box(44,210,44,c,0,6);
    for(let y=30;y<210;y+=24)p.box(44.6,2,44.6,d,0,6+y);for(let x=-14;x<=14;x+=9.3)p.box(3,180,1,d,x,26,22.3);
    p.box(50,40,50,c,0,216);
    for(const[fx,fz]of[[0,25.3],[0,-25.3]]){p.add(new THREE.CylinderGeometry(16,16,1.2,24),'#3b2f22',fx,236,fz,HP);p.add(new THREE.CylinderGeometry(14,14,1.4,24),'#fff8e1',fx,236,fz*1.01,HP);
      p.box(1.4,10,1.4,'#3b2f22',fx,236,fz*1.04);p.box(8,1.4,1.4,'#3b2f22',fx+4,235.3,fz*1.04);}
    for(const[fx,fz]of[[25.3,0],[-25.3,0]]){p.add(new THREE.CylinderGeometry(16,16,1.2,24),'#3b2f22',fx,236,fz,0,0,HP);p.add(new THREE.CylinderGeometry(14,14,1.4,24),'#fff8e1',fx*1.01,236,fz,0,0,HP);
      p.box(1.4,10,1.4,'#3b2f22',fx*1.04,236,fz);}
    p.box(46,26,46,d,0,256);p.add(new THREE.ConeGeometry(33,80,4),'#3f4e5a',0,322,0,0,Math.PI/4);
    for(const[x,z]of[[-20,-20],[20,-20],[-20,20],[20,20]])p.add(new THREE.ConeGeometry(3,16,6),'#3f4e5a',x,290,z);},
  towerbridge(p){const sd='#cbb894',b='#5d8aa8';
    for(const x of[-82,82]){p.box(10,40,58,'#9e9e9e',x,-6,0);p.box(46,124,46,sd,x,0,0);
      for(let y=50;y<120;y+=24)p.box(10,12,1,'#4a3f30',x,y,23.2);
      for(const[dx,dz]of[[-20,-20],[20,-20],[-20,20],[20,20]]){p.cyl(4,4,20,8,sd,x+dx,124,dz);p.add(new THREE.ConeGeometry(5,14,8),b,x+dx,151,dz);}
      p.add(new THREE.ConeGeometry(26,30,4),b,x,139,0,0,Math.PI/4);}
    p.box(280,8,32,'#7d8a94',0,30);p.box(280,3,32.4,'#5d6a74',0,38);p.box(118,10,20,b,0,112);
    for(const sx of[-1,1]){p.add(new THREE.BoxGeometry(72,3,3),b,sx*122,69,15,0,0,-sx*1.06);p.add(new THREE.BoxGeometry(72,3,3),b,sx*122,69,-15,0,0,-sx*1.06);}},
  eye(p){const hub=112,R=95;p.box(80,4,60,'#c9c5bd');
    p.add(new THREE.TorusGeometry(R,2.4,6,56),'#f5f5f5',0,hub,0);p.add(new THREE.TorusGeometry(R*.96,1.2,4,56),'#e0e0e0',0,hub,0);
    for(let i=0;i<16;i++){const a=i*TAU/16;p.add(new THREE.BoxGeometry(.8,R,.8),'#e8e8e8',Math.cos(a)*R/2,hub+Math.sin(a)*R/2,0,0,0,a-HP);}
    p.add(new THREE.CylinderGeometry(7,7,14,12),'#cfd8dc',0,hub,0,HP);
    for(let i=0;i<28;i++){const a=i*TAU/28;p.ball(1,'#bfe8f5',Math.cos(a)*(R+6),hub+Math.sin(a)*(R+6),0,1,6,4,5);}
    for(const sx of[-1,1])p.add(new THREE.BoxGeometry(4,124,4),'#e0e0e0',sx*20,hub/2,-20,.36,0,sx*.2);},
  stpauls(p){const c='#e8e2d3',sd='#d4ccba';p.box(150,4,110,'#cfc8b6');
    p.box(140,46,90,c,0,4);p.box(142,4,92,sd,0,50);
    for(let x=-30;x<=30;x+=10)p.cyl(2.6,2.6,40,8,'#ffffff',x,8,48);p.add(prismGeo(76,16,6),c,0,52,48);
    for(const x of[-58,58]){p.box(22,40,22,c,x,50,30);p.cyl(9,10,16,10,c,x,90,30);p.add(new THREE.ConeGeometry(8,16,10),'#8a9a9a',x,114,30);}
    p.cyl(38,40,28,24,c,0,54);for(let a=0;a<20;a++){const r=a*TAU/20;p.cyl(1.6,1.6,24,6,'#ffffff',Math.cos(r)*42,56,Math.sin(r)*42);}
    p.cyl(44,44,3,24,sd,0,80);p.add(new THREE.SphereGeometry(36,24,14,0,TAU,0,HP),'#9aa8a8',0,83,0,0,0,0,1,1.15,1);
    p.cyl(6,7,16,12,c,0,124);p.add(new THREE.ConeGeometry(5,8,10),'#d4a017',0,144);p.box(1.4,8,1.4,'#d4a017',0,148);p.box(5,1.4,1.4,'#d4a017',0,153);},
  cab(p){wheels(p,[-11,11],8.6);p.box(38,9,19,'#1c1c1c',0,3);p.box(22,9,17.5,'#1c1c1c',-1,12);p.box(22.4,4,17.8,GLASS,-1,14);
    p.box(1,6,15,GLASS,10.4,13);p.box(23,1.6,18,'#2b2b2b',-1,21);p.box(5,2.4,3,'#ffca28',2,22.6);
    p.box(1.2,2,3,'#fff2a8',19,7,6);p.box(1.2,2,3,'#fff2a8',19,7,-6);p.box(1.2,2,3,'#ff6b6b',-19,7,6);p.box(1.2,2,3,'#ff6b6b',-19,7,-6);},
  dbus(p){wheels(p,[-21,21],10.6);p.box(64,34,24,'#d32f2f',0,3);for(const y of[12,28])p.box(58,6,24.6,GLASS,-1,y);
    p.box(64.4,1.6,24.4,'#b71c1c',0,22);p.box(64,2,24,'#c62828',0,37);p.box(.8,8,20,GLASS,32.1,11);
    p.box(1.2,2.2,3.4,'#fff2a8',32.3,5,8);p.box(1.2,2.2,3.4,'#fff2a8',32.3,5,-8);},
  postbox(p){p.cyl(5,5,1.4,12,'#b71c1c');p.cyl(4.6,4.6,16,12,'#d32f2f',0,1);p.add(new THREE.SphereGeometry(4.6,12,6,0,TAU,0,HP),'#d32f2f',0,17,0);p.box(6,1,1,'#1d1d1d',0,13,4.4);},
  /* ---------- Tokyo ---------- */
  tokyotower(p){const R='#ff5a36',Wt='#ffffff';p.box(130,4,130,'#cfc8b6');
    for(const[sx,sz]of[[-1,-1],[1,-1],[-1,1],[1,1]]){p.add(new THREE.BoxGeometry(10,178,10),R,sx*36,88,sz*36,-sz*.231,0,sx*.225);
      p.add(new THREE.BoxGeometry(10.6,12,10.6),Wt,sx*44,42,sz*44,-sz*.231,0,sx*.225);}
    p.box(64,14,64,Wt,0,140);p.box(66,4,66,R,0,154);
    let sd=40;for(let i=0;i<6;i++){const ns=sd-5;sqf(p,sd,ns,22,i%2?Wt:R,158+i*22);sd=ns;}
    p.box(18,10,18,Wt,0,290);p.cyl(2.2,1.2,40,6,R,0,300);},
  skytree(p){const c='#e8f1f8',sb='#b9cfe0';p.box(100,4,100,'#cfc8b6');p.add(new THREE.CylinderGeometry(26,44,40,3),sb,0,24,0);
    p.cyl(12,26,340,12,c,0,4);for(let y=30;y<340;y+=26){const rr=12+(1-y/340)*14+.6;p.cyl(rr,rr,2,12,sb,0,4+y);}
    p.cyl(30,24,20,16,'#dfe9f2',0,340);p.cyl(30.6,30.6,3,16,'#6fb7e0',0,350);
    p.cyl(9,12,80,12,c,0,360);p.cyl(20,18,12,14,'#dfe9f2',0,440);p.cyl(20.6,20.6,2,14,'#6fb7e0',0,446);
    p.cyl(5,7,70,10,c,0,452);p.cyl(1.6,2.6,80,8,'#ffffff',0,522);},
  pagoda(p){const r='#c0392b',k='#3e3a39';p.box(74,6,74,'#bdb39c');
    let y=6,sd=44;for(let i=0;i<5;i++){p.box(sd,15,sd,r,0,y);p.box(sd*.5,8,.8,'#f2e3c6',0,y+4,sd/2+.1);
      p.add(new THREE.ConeGeometry((sd+22)*Math.SQRT1_2,9,4),k,0,y+15+4.5,0,0,Math.PI/4);y+=24;sd*=.86;}
    p.cyl(1.6,1.6,26,6,'#d4a017',0,y);for(let i=0;i<5;i++)p.cyl(3,3,1.6,8,'#d4a017',0,y+4+i*4);},
  torii(p){const r='#e53935';for(const x of[-26,26]){p.cyl(4,4.6,58,12,r,x,0,0);p.cyl(5.5,5.5,4,12,'#2b2b2b',x,0,0);}
    p.box(66,5,6,r,0,44);p.box(86,5,9,'#2b2b2b',0,58);p.box(80,4,8,r,0,54);p.box(6,10,2,'#2b2b2b',0,46,3.6);},
  sakura(p){const tr='#4e3b31';p.cyl(1.6,2.8,15,8,tr);p.add(new THREE.CylinderGeometry(.7,1.2,10,6),tr,3,17,1,0,0,-.7);
    const C=['#f3c6d3','#eab0c4','#f8dbe4','#e59fb8'];[[0,25,0,11],[6,22,3,8],[-6,22,-3,8.5],[2,31,-4,8],[-4,30,4,7.5],[5,28,-6,6.5]].forEach(([x,y,z,r],i)=>p.add(new THREE.SphereGeometry(r,14,10),C[i%4],x,y,z,0,0,0,1,.85,1));},
  vending(p,v){const c=['#e53935','#1e88e5','#f5f5f5'][v];p.box(12,24,10,c);p.box(10,12,.6,'#e3f2fd',0,9,5.1);
    for(let r=0;r<3;r++)for(let k=0;k<4;k++)p.box(1.6,2.4,.6,['#ff7043','#66bb6a','#42a5f5','#ffca28'][(r+k)%4],-3.6+k*2.4,10+r*3.6,5.5);
    p.box(10,1.6,.6,'#263238',0,4,5.1);},
});

/* ---------- local architecture ---------- */
function hipGeo(w,d,h,top=.12){return new THREE.CylinderGeometry(top*Math.SQRT1_2,Math.SQRT1_2,h,4,1).rotateY(Math.PI/4).scale(w,1,d);}
function hip(p,w,d,h,c,y,top,x=0,z=0){p.add(hipGeo(w,d,h,top),c,x,y+h/2,z);}
Object.assign(BUILD,{
  /* Chicago brick bungalow: low hip roof, front bay, limestone trim */
  bungalow(p,v){const b=['#9c4a33','#b5653f','#7f3b2b','#a8573a'][v],tr='#eadfc8',rf=['#4a4440','#5b3a2e','#3f4a50','#55524d'][v];
    p.box(38,4,50,'#cfc6b6');p.box(36,16,48,b,0,4);p.box(36.8,1.4,48.8,tr,0,20);hip(p,42,54,12,rf,21.4,.2);
    p.box(12,7,8,b,0,23,16);p.add(prismGeo(14,4.5,10),rf,0,30,16);p.box(8,3.6,.6,GLASS,0,25,20.1);
    p.box(18,13,5,b,-5,4,26.4);p.box(14,6,.6,GLASS,-5,9,29);p.box(19,1.2,6,tr,-5,17,26.4);
    p.box(7,11,.6,'#5d4037',11,4,24.1);p.box(10,4,5,'#cfc6b6',11,0,26.5);
    for(const z of[-12,6]){p.box(.6,6,8,GLASS,18.1,9,z);p.box(.6,6,8,GLASS,-18.1,9,z);}
    p.box(4,9,4,b,-12,26,-10);},
  /* Chicago greystone three-flat */
  threeflat(p,v){const st=['#bdb5a6','#c9c1b0','#a9a39a'][v],sd=shade(st,-.2);
    p.box(34,44,46,'#8a5a44',0,0,-4);p.box(36,44,4,st,0,0,20);p.box(14,40,5,st,7,2,23.5);
    for(let f=0;f<3;f++){const y=6+f*13;p.box(11,8,.6,GLASS,7,y,26.1);p.box(6,8,.6,GLASS,-9,y,22.1);p.box(36.4,1,4.4,shade(st,-.1),0,y-2,20);}
    p.box(37,3,5.5,sd,0,44,20.5);p.box(15,2.6,6,sd,7,42,23.5);
    p.box(8,5,6,st,-9,0,25);p.box(6,10,.6,'#4e342e',-9,5,22.1);p.box(4,6,4,'#8a5a44',-10,44,-15);},
  /* New York brownstone with a high stoop */
  brownstone(p,v){const c=['#7b4b36','#8a5a44','#6d5a4e'][v],dk=shade(c,-.3),lt=shade(c,.15);
    p.box(26,52,36,c,0,0,-6);p.box(26.6,4,36.6,dk,0,52,-6);p.box(27.4,1.6,3,dk,0,55,11.5);
    for(let f=0;f<4;f++){const y=10+f*10.5;for(const x of f?[-7,0,7]:[0,7]){p.box(4.6,7.6,.6,GLASS,x,y,12.1);p.box(5.8,1.2,1,lt,x,y+7.8,12.3);}}
    p.box(4.6,4.6,.6,GLASS,5,2,12.1);p.box(5,9,.6,'#3e2723',-7,10,12.1);p.box(7,1.2,2,lt,-7,19.4,12.6);
    for(let k=0;k<5;k++)p.box(8,10-2*k,2.6,shade(c,.08),-7,0,13.3+k*2.4);
    for(const x of[-11.2,-2.8])p.add(new THREE.BoxGeometry(.6,.6,15),'#1e1e1e',x,13,19,.6,0,0);},
  /* New York tenement: fire escapes and a rooftop water tower */
  tenement(p,v){const c=['#9b3d2e','#a65a3c','#7d4a3a'][v],dk=shade(c,-.3),aw=['#2e7d32','#c62828','#1565c0'][v];
    p.box(44,72,50,c,0,0,-3);p.box(45,3.6,51,dk,0,72,-3);
    p.box(44.4,10,1,'#2e3b46',0,0,22.2);p.box(36,6,.6,'#ffe3a0',0,2,22.8);p.box(40,1.2,6,aw,0,11,25,0,.3);
    for(let f=0;f<5;f++){const y=14+f*11.5;for(const x of[-16,-8,8,16]){p.box(4.6,7,.6,GLASS,x,y,22.1);p.box(5.6,1,1,shade(c,.2),x,y+7.2,22.3);}
      p.box(18,.8,5,'#222222',0,y-1.2,24.6);p.box(18,3,.4,'#222222',0,y-.4,27);p.add(new THREE.BoxGeometry(.6,13,.6),'#222222',0,y+4.6,24.6,0,0,.75);}
    for(const[x,z]of[[6,-18],[14,-18],[6,-10],[14,-10]])p.box(1,6,1,'#5d4037',x,75.6,z);
    p.cyl(6,6,8,10,'#8d6e63',10,81.6,-14);p.add(new THREE.ConeGeometry(6.6,5,10),'#5d4037',10,92.1,-14);},
  /* art deco setback skyscraper */
  nysetback(p,v){const c=['#d8cbb0','#c4c7cc'][v],pr=shade(c,-.18),tiers=[[90,110],[74,90],[58,60],[42,40],[28,20]];let y=0;
    p.box(90.6,9,90.6,'#3a4048');
    for(const[s,h]of tiers){p.box(s,h,s,c,0,y);const n=Math.max(2,Math.round(s/12));
      for(let i=0;i<=n;i++){const q=-s/2+i*s/n;p.box(2,h,1,pr,q,y,s/2+.3);p.box(2,h,1,pr,q,y,-s/2-.3);p.box(1,h,2,pr,s/2+.3,y,q);p.box(1,h,2,pr,-s/2-.3,y,q);}
      p.box(s+1.4,2,s+1.4,pr,0,y+h-2);y+=h;}
    p.cyl(1.4,.3,20,6,'#e8e8e8',0,y);},
  /* neoclassical government building with a portico */
  federal(p,v){const c=['#efe9dc','#e2d6bf'][v],sd=shade(c,-.1);
    p.box(110,6,72,sd,0,0,-4);p.box(104,46,64,c,0,6,-4);p.box(108,5,68,shade(c,-.08),0,52,-4);p.box(100,6,60,shade(c,-.15),0,57,-4);
    for(let x=-25;x<=25;x+=10)p.cyl(2.4,2.6,40,10,'#ffffff',x,8,33);p.box(62,4,10,sd,0,48,33);p.add(prismGeo(62,11,10),c,0,52,33);
    p.box(64,2,6,sd,0,0,37);p.box(58,4,4,sd,0,2,35);
    for(const x of[-46,-38,38,46])for(const y of[14,30])p.box(5,9,.6,'#4b5a66',x,y,28.1);
    p.cyl(.5,.5,16,6,'#cfd8dc',0,63,-4);p.box(8,5,.4,'#1e88e5',4,73,-4);},
  /* Washington DC painted rowhouse with a round turret bay */
  dcrow(p,v){const c=['#f4a6a6','#a6d1f4','#f4e3a6','#b7e4c7','#e0b3f0','#f7c59f'][v],sl='#5c6670';
    p.box(24,34,40,c,0,0,-3);p.box(24.6,2,40.6,'#ffffff',0,34,-3);hip(p,24,40,6,sl,36,.7,0,-3);
    p.cyl(6,6,34,12,c,5,0,17.4);p.add(new THREE.ConeGeometry(7,9,12),sl,5,40.5,17.4);p.cyl(6.6,6.6,1.2,12,'#ffffff',5,34,17.4);
    for(const y of[7,18,27])p.box(4,6,.6,GLASS,5,y,23.5);
    p.box(5,9,.6,'#3e2723',-6,1,17.1);p.box(7,1.4,4,'#d7ccc8',-6,0,19);for(const y of[14,25])p.box(4,6,.6,GLASS,-6,y,17.1);},
  /* London white stucco terrace with chimney stacks */
  terrace(p,v){const door=['#1a237e','#b71c1c','#1b5e20'][v],w='#f5f3ee';
    p.box(26,52,40,w,0,0,-3);p.box(26.6,2,40.6,'#e2ded5',0,52,-3);hip(p,26,40,8,'#5a6068',54,.7,0,-3);
    p.box(4,10,8,'#efebe4',12,54,-3);for(const z of[-5,-1])p.cyl(1,1,3,6,'#b5523b',12,64,z);
    for(const x of[-9.5,-2.5])p.cyl(1.3,1.3,12,8,'#ffffff',x,2,21.5);p.box(10,2,6,'#ffffff',-6,14,19.8);p.box(5,10,.6,door,-6,2,17.1);
    p.box(4.2,7,.6,GLASS,6,4,17.1);
    for(let f=1;f<4;f++){const y=6+f*11.5;for(const x of[-7,0,7])p.box(4.2,7.4,.6,GLASS,x,y,17.1);}
    p.box(25,2.6,2.6,'#1d1d1d',0,17,18.4);p.box(26,4,.5,'#1d1d1d',0,0,22.8);},
  /* red-brick Victorian house with a gabled bay */
  victorian(p,v){const b=['#a0412d','#8e3b2a','#b5523b'][v],sl='#4b4f55';
    p.box(36,32,38,b,0,0,-4);p.add(prismGeo(38,16,40),sl,0,32,-4);
    p.box(16,30,6,b,-8,0,18);p.add(prismGeo(17.5,9,7),sl,-8,30,18);p.box(16.6,1,6.6,'#ffffff',-8,15,18);
    p.box(11,8,.6,GLASS,-8,4,21.1);p.box(11,8,.6,GLASS,-8,19,21.1);
    p.box(6,11,.6,'#2e4a3a',8,1,15.1);p.box(10,1,5,'#ffffff',8,13,17.5);p.box(6,8,.6,GLASS,8,19,15.1);
    for(const x of[-14,14])p.box(4,14,4,b,x,36,-14);p.box(40,3,1.5,b,0,0,23.5);},
  /* Tudor-style London pub */
  pub(p,v){const f=['#1b4d3e','#6d1b2b','#1f2f5a'][v],tb='#3b2a1e';
    p.box(44,14,34,f,0,0,-2);p.box(40,9,.6,'#ffe3a0',0,3,15.1);p.box(46,2,36,'#c9a227',0,13,-2);
    p.box(46,14,36,'#f4efe2',0,14,-2);for(let x=-21;x<=21;x+=7)p.box(1.6,14,.6,tb,x,14,16.1);p.box(46,1.4,.6,tb,0,21,16.1);
    for(const x of[-14,0,14])p.box(5,5,.6,GLASS,x+3.5,23,16.2);
    p.add(prismGeo(38,16,48),'#7a4a3a',0,28,-2,0,HP);p.box(5,10,5,'#8e4b2f',-15,34,-6);
    p.box(10,1,1,'#222222',19,24,17);p.box(1,9,8,'#d4a017',23,14,20);for(const x of[-15,15])p.ball(2.6,'#e91e63',x,13,17.5,0);},
  /* the Gherkin */
  gherkin(p){p.box(80,2,80,'#c9c5bd');const H=246,rad=y=>y<90?42*(1-Math.pow((90-y)/90,2)*.25):42*Math.sqrt(Math.max(0,1-Math.pow((y-90)/(H-90),2)));
    const pts=[];for(let y=0;y<=H;y+=6)pts.push(new THREE.Vector2(Math.max(.01,rad(y)),y));p.add(new THREE.LatheGeometry(pts,24),'#2e5266',0,2,0);
    for(let i=0;i<6;i++)for(let k=0;k<24;k++){const y=k*10+5,a=i*TAU/6+y*.012,r=rad(y)+.4;if(r<3)continue;
      p.add(new THREE.BoxGeometry(4,10.5,.8),'#9cc3d5',Math.cos(a)*r,y+2,Math.sin(a)*r,0,HP-a,0);}},
  /* the Shard */
  shard(p){p.box(90,2,90,'#c9c5bd');sqf(p,86,8,380,'#a9cde0',2);
    for(let y=30;y<370;y+=30){const s=86-78*(y/380)+.6;sqf(p,s,s-.3,1,'#d8eaf3',2+y);}
    for(const[x,z]of[[-4,-4],[4,-4],[-4,4],[4,4]])p.add(new THREE.ConeGeometry(3,52,4),'#cfe6f2',x,382+26-Math.abs(x+z)*1.5,z);},
  /* small Japanese house */
  jhouse(p,v){const w=['#f2efe6','#e8e0d0','#dfe6ea','#f0e2c8'][v],rf=['#3d4a57','#4a4a4a','#5b4636','#2f4f4f'][v];
    p.box(30,20,26,w,0,0,-2);p.box(31,1,27,shade(w,-.15),0,10,-2);hip(p,38,34,8,rf,20,.25,0,-2);
    p.box(8,9,.6,'#8d6e63',-8,0,11.1);p.box(8,5,.6,GLASS,6,3,11.1);p.box(10,5,.6,GLASS,-6,13,11.1);p.box(6,5,.6,GLASS,8,13,11.1);
    p.box(12,1,4,'#9e9e9e',-6,11.5,13);p.box(12,3,.4,'#9e9e9e',-6,12.5,15);p.box(5,4,3,'#eceff1',11,1,12.6);p.box(34,4,1.4,'#b0a99c',4,0,16.3);},
  /* skinny Tokyo "pencil" building with a vertical sign */
  pencil(p,v){const c=['#d7ccc8','#cfd8dc','#ffe0b2','#c5cae9'][v],sg=['#ff1744','#00b0ff','#ffd600','#76ff03'][v];
    p.box(22,78,28,c,0,0,-1);p.box(20,7,.6,'#ffe082',0,0,13.1);
    for(let f=0;f<7;f++){const y=9+f*10;p.box(16,6,.6,GLASS,-1,y,13.1);p.box(22.4,1,28.4,shade(c,-.12),0,y-2,-1);}
    p.box(3,40,6,sg,9.5,22,15);for(let k=0;k<4;k++)p.box(3.4,3,4,'#ffffff',9.5,26+k*9,15);
    p.cyl(3,3,4,8,'#b0bec5',-5,78,-6);p.box(16,6,1,shade(sg,.3),0,78,-12);},
  /* convenience store */
  konbini(p,v){const s=[['#43a047','#1e88e5','#ffffff'],['#ff7043','#43a047','#e53935'],['#1e88e5','#ffffff','#1e88e5']][v];
    p.box(54,22,36,'#f5f5f5',0,0,-2);p.box(54.6,2,36.6,'#e0e0e0',0,22,-2);
    for(let i=0;i<3;i++)p.box(54.4,2,.6,s[i],0,15+i*2.2,16.1);
    p.box(42,12,.6,'#bfe9ff',4,1,16.1);p.box(8,12,.7,'#90caf9',-21,1,16.2);
    p.cyl(.8,.8,20,6,'#9e9e9e',25,0,18);p.box(8,8,2,s[0],25,20,18);p.box(8,1.6,2.2,s[1],25,23,18);
    p.box(8,4,6,'#cfd8dc',10,24,-8);p.box(8,4,6,'#cfd8dc',-6,24,-8);},
  /* Tokyo apartment block with balconies */
  tkapt(p,v){const c=['#f3eee4','#e3e7ea'][v];
    p.box(58,72,32,c,0,0,-5);p.box(10,8,.6,'#ffe082',0,0,11.1);p.box(14,1,6,'#9e9e9e',0,8,14);
    for(let f=1;f<7;f++){const y=f*10;p.box(54,7,.6,'#8fb3c7',0,y+1.2,11.1);p.box(58,1.2,6,shade(c,-.08),0,y,14);p.box(58,4,.4,'#a8d4e6',0,y+1.2,17);
      for(const x of[-19.3,0,19.3])p.box(.6,5,6,'#cfcfcf',x,y+1,14);}
    p.box(20,6,14,c,-12,72,-8);p.cyl(4,4,5,10,'#b0bec5',14,72,-10);},
  /* traffic light on a mast arm reaching over the road */
  tlight(p,v){const sx=v?-1:1,c='#3d4650';p.cyl(1.4,1.9,46,8,c);p.box(34,1.6,1.6,c,sx*17,44,0);p.box(5,14,4,'#2b2f33',sx*30,30,0);
    for(const[y,col]of[[40,'#ff5252'],[35.5,'#ffd54f'],[31,'#69f0ae']])p.box(3,3,.6,col,sx*30,y,2.2);
    p.box(4,8,3,'#2b2f33',0,24,2);p.box(2.4,2.4,.6,'#ff8a65',0,28,3.6);},



  /* --- row-house storeys (each storey is its own piece) --- */
  rhf(p,v){const w=RH_PAL[v];rowFl(p,26,11,42,w,'#a9e1f1','#ffffff',[-6,6]);},
  rhb(p,v){const w=RH_PAL[v];rowFl(p,26,11,42,w,'#a9e1f1','#ffffff',[6]);p.box(7,9.6,.8,'#5d4037',-6,1,21.2);p.box(10,1.4,4,'#cfd8dc',-6,0,23);},
  rht(p,v){const w=RH_PAL[v];rowFl(p,26,11,42,w,'#a9e1f1','#ffffff',[-6,6]);p.add(prismGeo(28.5,9,44),['#5d4037','#455a64','#6d4c41','#37474f'][v%4],0,11);p.box(5,4,.6,'#fff3c4',0,12.5,20.5);},
  bsf(p,v){const c=BS_PAL[v];rowFl(p,26,11,40,c,GLASS,shade(c,-.25),[-7,0,7]);for(const x of[-7,0,7])p.box(5.6,1,1,shade(c,.18),x,8.6,20.2);},
  bsb(p,v){const c=BS_PAL[v];rowFl(p,26,11,40,c,GLASS,shade(c,-.25),[6]);p.box(5,8.5,.6,'#3e2723',-7,2,20.1);
    for(let k=0;k<4;k++)p.box(8,8-2*k,2.4,shade(c,.08),-7,0,21.2+k*2.4);p.add(new THREE.BoxGeometry(.6,.6,12),'#1e1e1e',-11,7,25,.6,0,0);},
  bst(p,v){const c=BS_PAL[v];rowFl(p,26,11,40,c,GLASS,shade(c,-.25),[-7,0,7]);p.box(27.4,2.4,41.4,shade(c,-.35),0,9.6);p.box(28,1.4,3,shade(c,-.35),0,8.4,20.4);},
  tef(p,v){rowFl(p,26,11,42,'#f5f3ee',GLASS,'#e2ded5',[-7,0,7]);p.box(24,2.2,2.2,'#1d1d1d',0,1.2,22);},
  teb(p,v){const d=['#1a237e','#b71c1c','#1b5e20'][v];rowFl(p,26,11,42,'#f5f3ee',GLASS,'#e2ded5',[6]);p.box(5,9,.6,d,-6,1,21.1);
    for(const x of[-9.5,-2.5])p.cyl(1.2,1.2,10,8,'#ffffff',x,0,24);p.box(10,1.4,5,'#ffffff',-6,10,23);p.box(26,3.5,.5,'#1d1d1d',0,0,25.5);},
  tet(p,v){rowFl(p,26,11,42,'#f5f3ee',GLASS,'#e2ded5',[-7,0,7]);hip(p,26,42,7,'#5a6068',11,.65);p.box(4,9,8,'#efebe4',12,11,0);p.cyl(1,1,3,6,'#b5523b',12,20,-2);p.cyl(1,1,3,6,'#b5523b',12,20,2);},
  dcf(p,v){const c=DC_PAL[v];rowFl(p,24,10,40,c,GLASS,'#ffffff',[-6]);p.cyl(6,6,10,12,c,5,0,20);p.box(4,5.5,.6,GLASS,5,2.5,26.1);},
  dcb(p,v){const c=DC_PAL[v];rowFl(p,24,10,40,c,GLASS,'#ffffff',[]);p.cyl(6,6,10,12,c,5,0,20);p.box(4,5.5,.6,GLASS,5,2.5,26.1);p.box(5,8,.6,'#3e2723',-6,.5,20.1);p.box(7,1.2,4,'#d7ccc8',-6,0,22);},
  dct(p,v){const c=DC_PAL[v];rowFl(p,24,10,40,c,GLASS,'#ffffff',[-6]);p.cyl(6,6,10,12,c,5,0,20);p.add(new THREE.ConeGeometry(7,9,12),'#5c6670',5,14.5,20);hip(p,24,40,5,'#5c6670',10,.75);},
  tnf(p,v){const c=TN_PAL[v];rowFl(p,44,11,48,c,GLASS,shade(c,-.3),[-16,-8,8,16]);p.box(18,.8,5,'#222222',0,1,26.5);p.box(18,3,.4,'#222222',0,1.8,29);p.add(new THREE.BoxGeometry(.6,12,.6),'#222222',0,6,26,0,0,.75);},
  tnb(p,v){const c=TN_PAL[v];rowFl(p,44,11,48,c,GLASS,shade(c,-.3),[]);p.box(40,7,.6,'#ffe3a0',0,1.5,24.1);p.box(40,1.2,6,['#2e7d32','#c62828','#1565c0'][v],0,9,27,0,.3);},
  tnt(p,v){const c=TN_PAL[v];rowFl(p,44,11,48,c,GLASS,shade(c,-.3),[-16,-8,8,16]);p.box(45,3,49,shade(c,-.3),0,9);
    for(const[x,z]of[[6,-16],[14,-16],[6,-8],[14,-8]])p.box(1,6,1,'#5d4037',x,12,z);p.cyl(6,6,8,10,'#8d6e63',10,18,-12);p.add(new THREE.ConeGeometry(6.6,5,10),'#5d4037',10,28.5,-12);},
  pcf(p,v){const[c,sg]=PC_PAL[v];rowFl(p,22,10,28,c,GLASS,shade(c,-.12),[-2]);p.box(3,10,6,sg,9.5,0,15);p.box(3.4,3,4,'#ffffff',9.5,4,15);},
  pcb(p,v){const[c,sg]=PC_PAL[v];rowFl(p,22,10,28,c,GLASS,shade(c,-.12),[]);p.box(20,7,.6,'#ffe082',0,1,14.1);},
  pct(p,v){const[c,sg]=PC_PAL[v];rowFl(p,22,10,28,c,GLASS,shade(c,-.12),[-2]);p.box(3,10,6,sg,9.5,0,15);p.cyl(3,3,4,8,'#b0bec5',-5,10,-6);p.box(16,6,1,shade(sg,.3),0,10,-12);},
  /* one storey of a stacked tower: every floor is its own piece, so towers topple like a stack of books */
  flr(p,v){const[w,gl,b]=FLR_PAL[v];p.box(66,1.6,66,b);p.box(64,12.4,64,w,0,1.6);
    for(const s of[-1,1]){p.box(54,6.6,.6,gl,0,4.6,s*32.05);p.box(.6,6.6,54,gl,s*32.05,4.6,0);for(const q of[-18,0,18]){p.box(1.4,6.6,.8,w,q,4.6,s*32.1);p.box(.8,6.6,1.4,w,s*32.1,4.6,q);}}},
  flrbase(p,v){const[w,gl,b]=FLR_PAL[v];p.box(66,1.6,66,b);p.box(64,12.4,64,w,0,1.6);
    for(const s of[-1,1]){p.box(56,9.5,.6,'#cfe8f5',0,2,s*32.05);p.box(.6,9.5,56,'#cfe8f5',s*32.05,2,0);}
    p.box(14,9,1,'#5d4037',0,1.6,32.4);p.box(30,1.2,6,b,0,11.6,34);},
  flrtop(p,v){const[w,gl,b]=FLR_PAL[v];p.box(66,1.6,66,b);p.box(64,10.8,64,w,0,1.6);p.box(66,1.6,66,b,0,12.4);
    for(const s of[-1,1]){p.box(54,6.6,.6,gl,0,4,s*32.05);p.box(.6,6.6,54,gl,s*32.05,4,0);}
    p.cyl(6,6,9,10,'#8d6e63',-14,14,-12);p.box(12,5,10,'#cfd8dc',14,14,10);p.cyl(.6,.4,18,6,'#9e9e9e',18,14,-18);},

  /* slim apartment tower floor with balconies */
  apt(p,v){const[w,ac]=APT_PAL[v];p.box(50,1.4,50,shade(w,-.15));p.box(46,10.6,46,w,0,1.4);
    for(const s of[-1,1]){p.box(38,5.5,.6,'#8fb3c7',0,3.6,s*23.05);p.box(46,1,5,shade(w,-.1),0,1.4,s*25.5);p.box(46,3,.4,ac,0,2.4,s*27.8);p.box(.6,5.5,30,'#8fb3c7',s*23.05,3.6,0);}},
  aptb(p,v){const[w,ac]=APT_PAL[v];p.box(50,1.4,50,shade(w,-.15));p.box(46,10.6,46,w,0,1.4);for(const s of[-1,1])p.box(40,8,.6,'#ffe3a0',0,2,s*23.05);p.box(18,1,7,ac,0,10,26);},
  aptt(p,v){const[w,ac]=APT_PAL[v];p.box(50,1.4,50,shade(w,-.15));p.box(46,9,46,w,0,1.4);p.box(50,1.6,50,shade(w,-.15),0,10.4);
    for(const s of[-1,1])p.box(38,5.5,.6,'#8fb3c7',0,3.6,s*23.05);p.ball(5,'#5fa55a',-12,13,-10,0);p.ball(4,'#6dbb63',-4,13,-14,0);p.cyl(4,4,6,8,'#b0bec5',12,12,8);},
  /* long slab block: tips over like a book on a shelf */
  slab(p,v){const[w,gl]=SLAB_PAL[v];p.box(110,1.6,46,shade(w,-.15));p.box(108,12.4,44,w,0,1.6);
    for(const s of[-1,1]){p.box(100,6.4,.6,gl,0,4.6,s*22.05);for(let x=-40;x<=40;x+=20)p.box(1.6,6.4,.8,w,x,4.6,s*22.1);}for(const s of[-1,1])p.box(.6,6.4,36,gl,s*54.05,4.6,0);},
  slabb(p,v){const[w,gl]=SLAB_PAL[v],aw=['#e53935','#1e88e5','#43a047','#fb8c00','#8e24aa'];p.box(110,1.6,46,shade(w,-.15));p.box(108,12.4,44,w,0,1.6);
    for(const s of[-1,1])for(let i=0;i<5;i++){const x=-44+i*22;p.box(18,8,.6,'#ffe3a0',x,2,s*22.05);p.box(20,1,4,aw[(i+v)%5],x,10.4,s*24);}},
  slabt(p,v){const[w,gl]=SLAB_PAL[v];p.box(110,1.6,46,shade(w,-.15));p.box(108,10.8,44,w,0,1.6);p.box(110,1.6,46,shade(w,-.15),0,12.4);
    for(const s of[-1,1])p.box(100,6.4,.6,gl,0,4,s*22.05);for(const x of[-30,0,30])p.box(12,5,10,'#cfd8dc',x,14,-6);},
  /* glass skyscraper floor */
  gls(p,v){const[g,m]=GLS_PAL[v];p.box(80,1.2,80,m);p.box(79,14.8,79,g,0,1.2);for(const s of[-1,1])for(let q=-30;q<=30;q+=15){p.box(1,14.8,.8,m,q,1.2,s*39.6);p.box(.8,14.8,1,m,s*39.6,1.2,q);}},
  glsb(p,v){const[g,m]=GLS_PAL[v];p.box(80,1.2,80,m);p.box(79,14.8,79,shade(g,.25),0,1.2);p.box(20,10,1,'#263238',0,1.2,39.8);p.box(34,1.4,10,m,0,12,44);},
  glst(p,v){const[g,m]=GLS_PAL[v];p.box(80,1.2,80,m);p.box(79,10,79,g,0,1.2);sqf(p,76,40,12,shade(g,-.1),11.2);p.cyl(.8,.3,26,6,'#eceff1',0,23);},
  /* stepped (wedding-cake) tower: three widths */
  stp1(p,v){const[w,wi]=STP_PAL[v];p.box(84,1.6,84,shade(w,-.2));p.box(82,12.4,82,w,0,1.6);for(const s of[-1,1])for(const q of[-27,-9,9,27]){p.box(12,6,.6,wi,q,4.6,s*41.05);p.box(.6,6,12,wi,s*41.05,4.6,q);}},
  stp2(p,v){const[w,wi]=STP_PAL[v];p.box(66,1.6,66,shade(w,-.2));p.box(64,12.4,64,w,0,1.6);for(const s of[-1,1])for(const q of[-18,0,18]){p.box(12,6,.6,wi,q,4.6,s*32.05);p.box(.6,6,12,wi,s*32.05,4.6,q);}},
  stp3(p,v){const[w,wi]=STP_PAL[v];p.box(48,1.6,48,shade(w,-.2));p.box(46,12.4,46,w,0,1.6);for(const s of[-1,1])for(const q of[-10,10]){p.box(12,6,.6,wi,q,4.6,s*23.05);p.box(.6,6,12,wi,s*23.05,4.6,q);}},
  /* giant book (book-stack sculptures) */
  book(p,v){const c=BOOK_PAL[v];p.box(72,1.6,48,c);p.box(72,1.6,48,c,0,8.4);p.box(3,10,48,shade(c,-.15),-34.5,0,0);p.box(68,6.8,45,'#f6f0de',1.5,1.6,0);
    for(let z=-18;z<=18;z+=12)p.box(.8,6.8,.4,'#e2d8bf',36,1.6,z);p.box(3.2,1.2,48.4,'#f1c40f',-34.5,2.5,0);p.box(3.2,1.2,48.4,'#f1c40f',-34.5,6.3,0);},
  /* shipping container */
  ctn(p,v){const c=CTN_PAL[v];p.box(80,26,30,c);for(let x=-36;x<=36;x+=6){p.box(1.2,24,1,shade(c,-.18),x,1,15.2);p.box(1.2,24,1,shade(c,-.18),x,1,-15.2);}
    p.box(1,24,28,shade(c,-.25),40.2,1,0);p.box(.6,22,.6,'#cfd8dc',40.9,2,-4);p.box(.6,22,.6,'#cfd8dc',40.9,2,4);p.box(80.4,1.2,30.4,shade(c,.12),0,24.8,0);},
  /* --- big late-game buildings (need about level 22) --- */
  arena(p,v){const w=['#d9d4c9','#cfd6de'][v];p.add(new THREE.CylinderGeometry(1,1.07,1,48).scale(112,46,92),w,0,23,0);
    for(let i=0;i<24;i++){const a=i/24*TAU;p.box(4,40,3,shade(w,-.15),Math.cos(a)*113,4,Math.sin(a)*93,-a+HP);}
    p.add(new THREE.CylinderGeometry(1,1,1,48).scale(115,5,95),'#f4f4f2',0,48.5,0);p.add(new THREE.CylinderGeometry(1,1,1,48).scale(100,1,82),v?'#c0392b':'#2f6fb8',0,51.2,0);
    p.add(new THREE.CylinderGeometry(1,1,1,40).scale(74,1,54),'#5cb85c',0,51.9,0);for(let i=-2;i<=2;i++)p.box(1.2,.4,100,'#ffffff',i*28,52.4,0);
    for(const[x,z]of[[-100,-70],[100,-70],[-100,70],[100,70]]){p.cyl(1.6,2,74,8,'#7b8590',x,0,z);p.box(14,7,3,'#fffde0',x,74,z);}
    p.box(30,14,4,'#222833',0,52,-86);p.box(26,10,.6,'#57d1ff',0,54,-83.6);},
  hospital(p,v){const w=['#eef1f4','#f3eee6'][v],gl='#7fb6d6';p.box(210,58,100,w,0,0,-30);p.box(90,112,84,shade(w,-.03),-50,0,38);
    for(let y=8;y<56;y+=12){p.box(206,5,.6,gl,0,y,20.1);p.box(206,5,.6,gl,0,y,-80.1);}
    for(let y=64;y<108;y+=11)p.box(86,5,.6,gl,-50,y,80.1);
    p.box(36,4,36,'#3b434b',-50,112,38);p.box(4,.6,16,'#ffffff',-56,116.2,38);p.box(4,.6,16,'#ffffff',-44,116.2,38);p.box(12,.6,4,'#ffffff',-50,116.2,38);
    p.box(30,10,8,'#e53935',50,58,-30);p.box(10,30,8,'#e53935',50,48,-30);
    p.box(50,3,22,'#cfd8dc',60,14,32);for(const x of[38,82])p.cyl(1.4,1.4,14,8,'#b0bec5',x,0,42);p.box(46,10,.6,'#9fd3ec',60,0,20.4);},
  mallblock(p,v){const w=['#e8dcc8','#dfe3e6'][v],s=['#ff6f91','#5ec8f2','#ffd23a','#7ed957','#b37bff'];p.box(240,46,170,w);p.box(242,4,172,shade(w,-.12),0,46);
    p.add(new THREE.SphereGeometry(40,24,12,0,TAU,0,Math.PI/2).scale(1,.55,1),'#a9d8ee',0,48,0);
    for(let i=0;i<8;i++){const x=-105+i*30;p.box(24,12,.8,'#bfe9ff',x,2,85.4);p.box(26,6,1.4,s[i%5],x,18,85.8);}
    p.box(50,26,2,'#ffffff',0,4,86.5);p.box(40,7,1,s[v*2],0,30,87.6);for(const[x,z]of[[-80,-50],[60,-60],[90,30],[-90,40]])p.box(18,8,14,'#cfd8dc',x,50,z);},
  condo(p,v){const c=[['#f3eee4','#9fc6dc'],['#e9e3f2','#b7a9d6'],['#e7efe6','#96c7a8']][v],h=[190,150,120];p.box(210,20,190,shade(c[0],-.08));
    [[-55,-40],[55,-50],[0,55]].forEach(([x,z],i)=>{p.box(56,h[i],56,c[0],x,20,z);for(let y=30;y<h[i]+14;y+=10){p.box(60,1.4,60,c[1],x,y,z);}p.box(30,6,30,'#b0bec5',x,h[i]+20,z);});
    p.box(60,.6,40,'#5ec8f2',-40,20.4,62);},
  garage(p,v){const c=['#b7b4ad','#c9c3b5'][v],cars=['#e53935','#1e88e5','#fdd835','#43a047','#fafafa','#8e24aa'];
    for(let f=0;f<4;f++){const y=f*15;p.box(200,2.6,180,c,0,y);if(f>0)for(let i=0;i<14;i++){const x=-88+(i%7)*29,z=i<7?-60:60;p.box(14,6,24,cars[(i+f*3)%6],x,y+2.6,z);}}
    p.box(200,3,180,shade(c,-.05),0,60);for(const x of[-95,-30,30,95])for(const z of[-85,0,85])p.box(5,60,5,shade(c,-.2),x,0,z);
    p.box(20,64,20,shade(c,-.1),90,0,-80);p.box(36,10,1,'#1565c0',0,46,90.6);p.box(8,7,1.4,'#ffffff',0,47.5,91.2);},
  twin(p,v){const g=['#5f8fb4','#7a9a8c'][v];p.box(210,30,180,'#cfcac0');p.box(212,3,182,'#a39e94',0,30);
    for(const x of[-52,52]){p.box(70,330,70,g,x,33,0);for(let y=45;y<360;y+=14)p.box(71,1.2,71,shade(g,.25),x,y,0);p.box(56,16,56,shade(g,-.2),x,363,0);p.cyl(1,.3,30,6,'#e0e0e0',x,379,0);}
    p.box(34,10,24,'#9fb6c8',0,170,0);},
  /* Japanese castle on a stone base */
  castle(p){const wh='#f6f4ef',rf='#4f6b63',dk='#2f3b37';sqf(p,140,112,40,'#8d8579',0);
    const T=[[90,22,74,108,92,14,.55],[70,18,58,86,74,12,.55],[52,16,42,66,56,11,.5],[34,14,28,46,40,14,.2]];let y=40;
    for(const[w,h,d,rw,rd,rh,top]of T){p.box(w,h,d,wh,0,y);for(let x=-w/2+8;x<w/2-4;x+=10){p.box(4,4,.6,dk,x,y+h*.45,d/2+.1);p.box(4,4,.6,dk,x,y+h*.45,-d/2-.1);}
      hip(p,rw,rd,rh,rf,y+h,top);p.add(prismGeo(rw*.32,rh*.8,8),rf,0,y+h+rh*.25,rd/2-4);y+=h+rh*.55;}
    for(const x of[-10,10])p.box(3,5,2,'#d4a017',x,y+2,0);},
});
// a storey of a narrow house: floor band, walls and a row of windows front and back
function rowFl(p,w,h,d,wall,win,trim,xs){p.box(w,1,d,trim);p.box(w-.4,h-1,d-.4,wall,0,1);for(const s of[-1,1])for(const x of xs)p.box(Math.min(6,w*.22),h*.5,.5,win,x,h*.3,s*(d/2-.15));}
const RH_PAL=['#e57373','#64b5f6','#ffd54f','#81c784','#ba68c8','#ffb74d','#f2efe9','#4db6ac'],BS_PAL=['#7b4b36','#8a5a44','#6d5a4e'],TN_PAL=['#9b3d2e','#a65a3c','#7d4a3a'],
  DC_PAL=['#f4a6a6','#a6d1f4','#f4e3a6','#b7e4c7','#e0b3f0','#f7c59f'],PC_PAL=[['#d7ccc8','#ff1744'],['#cfd8dc','#00b0ff'],['#ffe0b2','#ffd600'],['#c5cae9','#76ff03']];
const APT_PAL=[['#f3eee4','#ff8a65'],['#e3f2fd','#64b5f6'],['#fff3e0','#ffb74d'],['#e8f5e9','#81c784'],['#f3e5f5','#ba68c8']];
const SLAB_PAL=[['#eceff1','#6f9fc4'],['#d7ccc8','#5f8aa6'],['#ffe0b2','#6d9bc3'],['#cfd8dc','#4e7fa1']];
const GLS_PAL=[['#5f9fd0','#cfd8dc'],['#4d8f93','#e0e0e0'],['#7d8fb3','#eceff1'],['#3f6f9a','#b0bec5']];
const STP_PAL=[['#d8cbb0','#4b5a66'],['#c9a27e','#3e4a52'],['#bcc6cc','#2f3d47'],['#e6d2c3','#5a4a42']];
const BOOK_PAL=['#c62828','#1565c0','#2e7d32','#f9a825','#6a1b9a','#ef6c00','#00838f','#ad1457','#4e342e'];
const CTN_PAL=['#c0392b','#2471a3','#d68910','#1e8449','#7d3c98','#566573'];
/* ---------- Chicago ward landmarks ---------- */
Object.assign(BUILD,{
  wrigley(p){const brick='#7b3328',ivy='#3f7a2e';p.box(250,1.4,230,'#cfcac0');
    p.box(206,2,190,'#4caf50',0,1.4,0);for(let x=-90;x<=90;x+=30)p.box(15,.4,190,'#5cbf60',x,3.4,0);
    p.box(70,.6,70,'#c99a63',0,3.6,40,Math.PI/4);p.box(46,.8,46,'#4caf50',0,3.9,40,Math.PI/4);
    // grandstand wraps home plate (south) and both foul lines; ivy wall round the outfield (north)
    for(let i=0;i<14;i++){const a=Math.PI*(.05+i/13*.9),x=Math.cos(a)*112,z=Math.sin(a)*100;
      p.box(30,44,24,brick,x,0,z,-a+HP);p.box(30,10,26,'#22533a',x*.9,30,z*.9,-a+HP);p.box(31,4,25,'#f1ede4',x,44,z,-a+HP);}
    for(let i=0;i<12;i++){const a=-Math.PI*(.04+i/11*.92),x=Math.cos(a)*104,z=Math.sin(a)*92;p.box(26,18,6,ivy,x,0,z,-a+HP);}
    p.box(54,34,8,'#1f5a32',0,18,-100);p.box(50,10,8.6,'#f1ede4',0,40,-100);                         // centre field scoreboard
    for(const x of[-10,10])p.cyl(1.6,1.6,40,6,'#5a5a5a',x,0,118);p.box(52,16,4,'#c8102e',0,40,118);p.box(44,5,4.4,'#ffffff',0,45,118);  // the red marquee
    for(const[x,z]of[[-112,-60],[112,-60],[-112,70],[112,70]]){p.cyl(2,2.6,80,8,'#90a4ae',x,0,z);p.box(22,10,4,'#fff59d',x,80,z,Math.atan2(x,z));}},
  soldier(p){const R=118,seg=26;p.box(270,1.4,220,'#d9d6cf');
    for(let i=0;i<seg;i++){const a=i/seg*TAU,x=Math.cos(a)*R,z=Math.sin(a)*R*.78;p.box(30,50,16,'#cfd3d8',x,0,z,-a+HP);p.box(30,12,24,i%2?'#e85d2a':'#1d2b4f',x*.84,24,z*.84,-a+HP);}
    p.box(160,2,96,'#4caf50',0,1.4);p.box(160,.6,1.6,'#ffffff',0,3.6,-46);p.box(160,.6,1.6,'#ffffff',0,3.6,46);p.box(1.6,.6,96,'#ffffff',0,3.6);
    for(const sgn of[-1,1]){p.box(14,62,130,'#ece6d6',sgn*128,0,0);for(let z=-56;z<=56;z+=14)p.cyl(4,4.6,58,10,'#f4efe2',sgn*137,0,z);p.box(18,8,136,'#e2dbc8',sgn*134,58,0);}},
  lvarch(p){const st='#ead9b8',tr='#b5532c';for(const x of[-48,48]){p.box(20,50,20,st,x,0,0);p.box(24,6,24,'#d9c39c',x,50,0);}
    p.box(116,16,16,st,0,50,0);p.box(112,7,16.6,'#f2e6c8',0,53,0);p.box(36,7,17,'#1f8a4c',-38,53,0);p.box(36,7,17,'#c8243a',38,53,0);
    p.add(new THREE.CylinderGeometry(.01,1,1,4).scale(70,14,14),tr,0,73,0,0,Math.PI/4);p.box(120,3,20,tr,0,66,0);
    p.cyl(7,7,2,16,'#ffffff',0,58,8.5);p.cyl(5.6,5.6,2.4,16,'#1d2450',0,58,8.6);},
  mexart(p){const w='#e8875a';p.box(130,4,96,'#cfc8b8');p.box(122,44,88,w,0,4,0);p.box(126,4,92,'#c2633a',0,48,0);
    const cs=['#ffd23f','#1fa37a','#e23d6b','#3a86ff','#ff8c42'];for(let i=0;i<5;i++){p.box(22,30,1,cs[i],-48+i*24,10,44.4);p.box(1,30,16,cs[(i+2)%5],61.4,10,-32+i*16);}
    p.box(30,22,1.4,'#3b2a22',0,4,44.8);},
  mural(p){const cs=['#ffd23f','#1fa37a','#e23d6b','#3a86ff','#ff8c42','#8338ec'];p.box(44,24,8,'#d8cdb6');for(let i=0;i<6;i++){p.box(7,18,1,cs[i],-18.5+i*7.4,3,4.1);p.box(7,18,1,cs[5-i],-18.5+i*7.4,3,-4.1);}},
  pylon(p){const cs=['#e53935','#fb8c00','#fdd835','#43a047','#1e88e5','#8e24aa'];p.cyl(6,6.5,4,12,'#9e9e9e');for(let i=0;i<6;i++)p.cyl(4.6,4.6,6,12,cs[i],0,4+i*6);p.cyl(5.4,4.6,4,12,'#cfd8dc',0,40);},
  terminal(p){p.box(300,2,120,'#b9b6ae');p.box(286,30,70,'#d6dde4',0,2,-10);p.box(286,10,71,'#3d7fb8',0,14,-10);
    for(let x=-120;x<=120;x+=40)p.add(new THREE.CylinderGeometry(36,36,40,16,1,false,0,Math.PI).scale(1,1,.5),'#eef2f5',x,32,-10,0,0,HP);
    for(let x=-110;x<=110;x+=55){p.box(8,7,34,'#cfd8dc',x,10,42);p.box(14,12,8,'#cfd8dc',x,6,58);}},
  atctower(p){p.box(56,2,56,'#c9c5bd');p.cyl(9,12,170,12,'#e7e3da',0,2);p.cyl(26,14,18,12,'#d4d0c6',0,172);p.cyl(25,26,22,12,'#2f6f9e',0,190);p.cyl(27,25,6,12,'#e7e3da',0,212);p.cyl(1.4,1.4,26,6,'#d0d0d0',0,218);p.ball(2.4,'#ff3b30',0,245,0,1);},
  plane(p){const W='#f4f6f8',B='#1f4e9c';p.add(new THREE.CylinderGeometry(8,8,96,12),W,0,16,0,HP,0,0);p.ball(8,W,0,16,48,1,1,1,1.6);
    p.add(new THREE.ConeGeometry(8,22,12),W,0,18,-58,-HP,0,0);p.box(4,1,30,'#22303e',0,22,42);
    p.add(new THREE.BoxGeometry(120,2.4,20),W,0,12,4,0,0,0);p.add(new THREE.BoxGeometry(40,2,10),W,0,18,-50);p.box(2.4,22,16,B,0,18,-56);
    for(const x of[-26,26])p.add(new THREE.CylinderGeometry(4.6,4.6,16,10),'#c9ced4',x,7,10,HP,0,0);
    for(const x of[-4,4])p.cyl(1.4,1.4,8,6,'#333',x,0,-6);p.cyl(1.4,1.4,8,6,'#333',0,0,34);},
  trumptower(p){const g1='#9fb4c4',m='#c8d3dc';p.box(100,3,100,'#c9c5bd');p.box(92,190,74,g1,0,3);p.box(86,110,66,g1,0,193);p.box(74,80,56,g1,0,303);p.box(60,60,44,g1,0,383);
    for(const y of[193,303,383,443])p.box(94-(y-193)/8,3,76-(y-193)/10,m,0,y);p.cyl(2.4,1.2,74,8,'#e8e8e8',0,446);
    for(let y=14;y<186;y+=16)p.box(93,1,75,'#7d93a6',0,3+y);},
});
BUILD.fieldmuseum=(p,v)=>BUILD.lincoln(p,0);BUILD.mccormick=(p,v)=>BUILD.arena(p,1);
const STK={R_rowhouse:{c:2,f:['rhb','rhf','rht'],h:11,n:[5,8],pal:8},R_brownstone:{c:2,f:['bsb','bsf','bst'],h:11,n:[6,9],pal:3},R_terrace:{c:2,f:['teb','tef','tet'],h:11,n:[6,10],pal:3},
  R_dcrow:{c:2,f:['dcb','dcf','dct'],h:10,n:[5,8],pal:6},R_tenement:{c:2,f:['tnb','tnf','tnt'],h:11,n:[8,12],pal:3},R_pencil:{c:2,f:['pcb','pcf','pct'],h:10,n:[9,14],pal:4},S_office:{f:['flrbase','flr','flrtop'],h:14,n:[6,15],pal:6},S_apt:{f:['aptb','apt','aptt'],h:12,n:[7,16],pal:5},S_slab:{f:['slabb','slab','slabt'],h:14,n:[4,10],pal:4},
  S_glass:{f:['glsb','gls','glst'],h:16,n:[7,17],pal:4},S_step:{f:['stp1','stp2','stp3'],h:14,n:[9,16],pal:4,step:1},S_books:{f:['book'],h:10,n:[7,15],pal:9,jit:1},S_box:{c:1,f:['ctn'],h:26,n:[2,5],pal:6,jit:2}};
const FLR_PAL=[['#e9e4da','#7fb3d5','#b9b2a5'],['#cfd8dc','#4f7ea8','#90a4ae'],['#f2d7b6','#6d9bc3','#c9a27e'],['#d7ccc8','#5c7f99','#a1887f'],['#dfe9e1','#5d9c8f','#9fb8a5'],['#f4e1e1','#7a8fb8','#c49a9a']];

/* ================= vehicles: smooth bodies, real wheels, proper glass and lights ================= */
const VTINT='#465b6a',VHEAD='#f7f3e3',VCHROME='#d4d9df',VTAIL='#c4161c',VAMBER='#f59e0b',VTIRE='#17181a',VRIM='#aab0b7',VPLATE='#eef0f2',VBLACK='#15171a';
for(const c of[VTINT,VHEAD,VCHROME,VTAIL,VAMBER,'#3b4a55','#a9c4d4'])GLASSY.add(c);
function vExt(p,shape,width,color,bevel=1,z=0,curve=8){
  const g=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.1,width-2*bevel),bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel*.85,bevelSegments:2,curveSegments:curve});
  g.translate(0,0,-(width-2*bevel)/2+z);g.computeVertexNormals();p.add(g,color);}
function vWheel(p,x,z,r,tw,side,rim=VRIM){const g0=p.g0;p.g0=0;
  p.add(new THREE.CylinderGeometry(r-.55,r-.55,tw,14),VTIRE,x,r,z,Math.PI/2);
  for(const s of[-1,1])p.add(new THREE.TorusGeometry(r-.6,.6,4,14),VTIRE,x,r,z+s*(tw/2-.6));
  p.g0=.9;const fz=z+side*(tw/2-.15);
  p.add(new THREE.CylinderGeometry(r*.6,r*.6,.5,12),rim,x,r,fz,Math.PI/2);
  for(let i=0;i<5;i++){const a=i/5*TAU;p.add(new THREE.BoxGeometry(r*.5,.55,.4),'#7d848c',x+Math.cos(a)*r*.27,r+Math.sin(a)*r*.27,fz+side*.25,0,0,a);}
  p.add(new THREE.CylinderGeometry(r*.16,r*.16,.6,10),VCHROME,x,r,fz+side*.35,Math.PI/2);p.g0=g0;}
function vBox(p,w,h,d,c,x,y,z,rz=0){p.add(new THREE.BoxGeometry(w,h,d),c,x,y,z,0,0,rz);}
// a strut lying along the line from (x0,y0) to (x1,y1), on both sides of the body
function vStrut(p,x0,y0,x1,y1,z,c,t=.9){const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy);for(const s of[-1,1])vBox(p,t,L,.45,c,(x0+x1)/2,(y0+y1)/2,s*z,-Math.atan2(dx,dy));}
// lower body with wheel arches cut out of the side profile
function vLower(p,o){const{L,W,cl,wr,wx,belt,nose,paint}=o,ar=wr+.8,al=Math.asin(Math.min(.95,(wr-cl)/ar)),S=new THREE.Shape(),h=L/2;
  S.moveTo(-h+.3,cl+1.6);S.lineTo(-h+1.4,cl);
  for(const cx of wx){S.lineTo(cx-ar*Math.cos(al),cl);S.absarc(cx,wr,ar,Math.PI+al,-al,true);}
  S.lineTo(h-1.4,cl);S.lineTo(h-.2,cl+1.6);S.quadraticCurveTo(h+.2,nose-1.2,h-1,nose);
  S.lineTo(o.hood,belt);S.lineTo(o.trunk,belt);S.quadraticCurveTo(-h+.3,belt,-h,belt-2.2);S.lineTo(-h+.3,cl+1.6);
  vExt(p,S,W,paint,1);}
function vCabin(p,o){const{W,belt,roof,hood,ws,re,rb,paint}=o,S=new THREE.Shape(),Wg=W-3.2;
  S.moveTo(hood,belt-.3);S.lineTo(ws,roof-.7);S.quadraticCurveTo(ws-.5,roof,ws-1.6,roof);S.lineTo(re+1.4,roof);S.quadraticCurveTo(re,roof,re-.6,roof-.8);S.lineTo(rb,belt-.3);S.lineTo(hood,belt-.3);
  vExt(p,S,Wg,VTINT,.6);
  const R=new THREE.Shape();R.moveTo(ws-.3,roof-.35);R.quadraticCurveTo(ws-.6,roof+.45,ws-1.8,roof+.45);R.lineTo(re+1.5,roof+.45);R.quadraticCurveTo(re+.1,roof+.45,re-.3,roof-.35);R.lineTo(ws-.3,roof-.35);
  vExt(p,R,Wg+.6,paint,.4);
  const zs=Wg/2+.15;vStrut(p,hood,belt,ws,roof-.4,zs,paint);vStrut(p,rb,belt,re-.4,roof-.5,zs,paint,1.4);
  const bx=o.bp??(hood+re)/2+1.2;for(const s of[-1,1])vBox(p,1.2,roof-belt-.2,.45,paint,bx,(belt+roof)/2,s*zs);
  for(const s of[-1,1]){vBox(p,ws-rb-1.5,.35,.3,VCHROME,(ws+rb)/2-.5,belt+.1,s*(Wg/2+.05));}}
function vLights(p,o){const{L,W,belt,cl,paint}=o,h=L/2,yl=o.ly??belt-2.2,g0=p.g0;
  for(const s of[-1,1]){
    p.add(new THREE.SphereGeometry(1,10,7),VHEAD,h-.5,yl,s*(W/2-2.6),0,0,0,.65,o.round?1.2:.8,o.round?1.2:2.3);
    p.add(new THREE.SphereGeometry(1,10,6),VAMBER,h-.9,yl-1.5,s*(W/2-1.6),0,0,0,.4,.45,.9);
    p.add(new THREE.SphereGeometry(1,10,7),VTAIL,-h+.3,belt-1.8,s*(W/2-2.2),0,0,0,.5,.9,2.4);
    p.g0=.85;p.add(new THREE.BoxGeometry(1.6,1.1,1.9),paint,o.hood-1.2,belt+.9,s*(W/2+.9));p.g0=g0;
    p.add(new THREE.BoxGeometry(.25,.9,1.5),VTINT,o.hood-.4,belt+.9,s*(W/2+.9));
    for(const x of o.seams||[])vBox(p,.22,belt-cl-1.6,.12,'#101214',x,(belt+cl)/2+.4,s*(W/2+.02));
    for(const x of o.handles||[])vBox(p,1.3,.32,.18,VCHROME,x,belt-1.4,s*(W/2+.05));}
  p.g0=0;vBox(p,.5,1.7,o.grille??8,VBLACK,h+.05,cl+2.9,0);vBox(p,.5,.9,W-6,VBLACK,h,cl+1,0);
  vBox(p,.3,1.6,4.2,VPLATE,h+.25,cl+1.5,0);vBox(p,.3,1.6,4.2,VPLATE,-h-.15,belt-3.6,0);
  vBox(p,L-6,1.4,W-3,'#0c0d0e',0,cl+.4,0);p.g0=g0;}
// smooth lofted body: dozens of cross-sections along the car, each a rounded superellipse, wheel arches carved in
function sEll(c,p){return Math.sign(c)*Math.pow(Math.abs(c),2/p);}
function vLoft(slices,ring,closeEnds){const P=[],C=[],GL=[],I=[];const M=ring;
  for(const sl of slices){for(const v of sl){P.push(v[0],v[1],v[2]);const c=new THREE.Color(v[3]);C.push(c.r,c.g,c.b);GL.push(v[4]);}}
  const n=slices.length;for(let a=0;a<n-1;a++)for(let b=0;b<M-1;b++){const i0=a*M+b,i1=i0+1,j0=i0+M,j1=j0+1;I.push(i0,j0,i1,i1,j0,j1);}
  if(closeEnds)for(const a of[0,n-1]){const base=a*M,cx=P.length/3;let sx=0,sy=0,sz=0;for(let b=0;b<M;b++){sx+=P[(base+b)*3];sy+=P[(base+b)*3+1];sz+=P[(base+b)*3+2];}
    P.push(sx/M,sy/M,sz/M);const c=slices[a][0][3];const cc=new THREE.Color(c);C.push(cc.r,cc.g,cc.b);GL.push(slices[a][0][4]);
    for(let b=0;b<M-1;b++)a?I.push(base+b,cx,base+b+1):I.push(base+b+1,cx,base+b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  g.setAttribute('aGloss',new THREE.Float32BufferAttribute(GL,1));g.setIndex(I);g.computeVertexNormals();return g;}
function auto(p,o){const d={L:38,W:19.4,cl:2.2,wr:4.1,belt:10,roof:15.6,hood:8.6,ws:3.2,re:-7.4,rb:-13.4,trunk:-15.2,tw:3.2,bp:-2.2,nd:1.6,td:1.1,seams:[-2.6,8.3,-13],handles:[4.2,-5]};
  o=Object.assign(d,o);o.wx=o.wx||[-11.5,11.5];const{L,W,cl,wr,belt,roof,hood,ws,re,rb,trunk,paint}=o,hl=L/2,ar=wr+.75;
  const hw=x=>{const e=Math.min(1,Math.max(0,Math.abs(x)-(hl-8))/8);return W/2*(1-.2*e*e*e-.02);};
  const top=x=>x>hood?belt-o.nd*Math.pow((x-hood)/(hl-hood),1.7):x<trunk?belt-o.td*Math.pow((trunk-x)/(trunk+hl),1.7):belt;
  const bot=x=>{let b=cl+1.3*Math.pow(Math.max(0,Math.abs(x)-(hl-5))/5,2);for(const c of o.wx)if(Math.abs(x-c)<ar)b=Math.max(b,wr+Math.sqrt(ar*ar-(x-c)**2)*.98);return b;};
  // --- lower body
  const xs=new Set();for(let k=0;k<=30;k++){const t=k/30;xs.add(-hl+L*(.5-.5*Math.cos(Math.PI*t)));}
  for(const c of o.wx)for(let k=-4;k<=4;k++)xs.add(c+ar*k/4);
  const X=[...xs].sort((a,b)=>a-b),R=20,PE=5.5,slices=[];
  const XE=[-hl-1.1,-hl-.6,...X,hl+.6,hl+1.1],EF=x=>Math.abs(x)<=hl?[1,1]:Math.abs(x)<hl+.8?[.82,.8]:[.5,.55];
  for(const x of XE){const xc=clamp(x,-hl,hl),[fw,fh]=EF(x),b0=Math.min(bot(xc),top(xc)-1.2),t0=top(xc),yc=(b0+t0)/2-(1-fh)*.6,hh=(t0-b0)/2*fh,w=hw(xc)*fw,sl=[];
    for(let k=0;k<R;k++){const ph=-Math.PI/2+k/(R-1)*TAU;const z=w*sEll(Math.cos(ph),PE),y=yc+hh*sEll(Math.sin(ph),PE);sl.push([x,y,z,paint,.8]);}slices.push(sl);}
  const g0=p.g0;p.add(vLoft(slices,R,true),null);
  // --- greenhouse: glass with painted roof and pillars
  const gtop=x=>x>=ws?roof-(roof-belt)*Math.pow((x-ws)/(hood-ws),1.15):x<=re?roof-(roof-belt)*Math.pow((re-x)/(re-rb),1.1):roof;
  const gx=new Set();for(let k=0;k<=18;k++)gx.add(rb+(hood-rb)*k/18);for(const x of[ws,ws-.5,re,re+.5,o.bp-.75,o.bp+.75])gx.add(x);
  const GX=[...gx].filter(x=>x>=rb&&x<=hood).sort((a,b)=>a-b),GR=15,QE=3.2,gs=[];
  for(const x of GX){const t=Math.max(belt+.25,gtop(x)),w=hw(x)*.94,sl=[],slope=x>ws||x<re,bpil=Math.abs(x-o.bp)<.76;
    for(let k=0;k<GR;k++){const ph=k/(GR-1)*Math.PI,cs=Math.cos(ph),sn=Math.sin(ph),yy=belt-.35+(t-belt+.35)*sEll(sn,QE),f=1-.2*(yy-belt)/(roof-belt+.01),z=w*sEll(cs,QE)*f;
      const u=Math.abs(cs);let c=VTINT,gl=1;
      if(!slope&&u<.62)c=paint,gl=.8;                 // roof
      if(slope&&u>.5&&u<.9)c=paint,gl=.8;             // A and C pillars
      if(bpil&&u>.6)c=paint,gl=.8;                    // B pillar
      if(u>.985)c=VCHROME,gl=1;                       // window sill trim
      sl.push([x,yy,z,c,gl]);}gs.push(sl);}
  p.add(vLoft(gs,GR,false),null);
  // --- details
  const s3=[-1,1];p.g0=0;
  for(const s of s3){const yh=top(hl-1)-1.5,zh=hw(hl)*.82-2.4;
    p.add(new THREE.SphereGeometry(1,10,7),'#20252a',hl+.35,yh,s*zh,0,0,0,.55,o.round?1.35:.95,o.round?1.35:2.7);
    p.add(new THREE.SphereGeometry(1,10,7),VHEAD,hl+.5,yh,s*zh,0,0,0,.5,o.round?1.15:.75,o.round?1.15:2.4);
    p.add(new THREE.SphereGeometry(1,10,6),VAMBER,hl+.2,yh-1.4,s*(zh+1.2),0,0,0,.4,.35,.8);
    p.add(new THREE.SphereGeometry(1,10,7),VTAIL,-hl-.35,top(-hl+1)-1.6,s*(hw(hl)*.82-2.4),0,0,0,.5,.9,2.6);
    p.g0=.8;p.add(new THREE.SphereGeometry(1,10,8),paint,hood-1.3,belt+1,s*(hw(hood)*.94+.5),0,0,0,.9,.7,1.1);vBox(p,.6,.4,1.2,'#1b1d20',hood-1.3,belt+.6,s*(hw(hood)*.94-.1));p.g0=0;
    p.add(new THREE.BoxGeometry(.2,.9,1.6),VTINT,hood-.45,belt+1,s*(hw(hood)*.94+.5));
    for(const x of o.seams)vBox(p,.22,belt-cl-2.4,.12,'#0e1012',x,(belt+cl)/2+.7,s*(hw(x)+.03));
    for(const x of o.handles)vBox(p,1.3,.32,.18,VCHROME,x,belt-1.5,s*(hw(x)+.08));
    vBox(p,L-12,.6,.2,'#1b1d20',0,cl+2.2,s*(hw(0)+.02));}
  const yg=top(hl-1);vBox(p,.5,1.8,o.grille??7.5,VBLACK,hl+.75,yg-3.3,0);vBox(p,.5,1.1,W-8,VBLACK,hl+.7,cl+1.9,0);
  vBox(p,.3,1.4,3.8,VPLATE,hl+1.05,cl+2.6,0);vBox(p,.3,1.4,3.8,VPLATE,-hl-1.05,top(-hl+1)-3.5,0);
  for(const sx of[-1,1])vBox(p,.5,.7,W-6,'#2a2d31',sx*(hl+.95),cl+1.2,0);
  for(const x of o.wx)p.add(new THREE.CylinderGeometry(ar-.05,ar-.05,W-4.5,16),'#0b0c0d',x,wr,0,Math.PI/2);
  p.g0=g0;for(const x of o.wx)for(const s of s3)vWheel(p,x,s*(W/2-1.45),wr,o.tw,s,o.rim);}
const AUTO_TYPES=[
  {},                                                                                                   // sedan
  {belt:11.4,roof:18.6,hood:10,ws:5.2,re:-12.6,rb:-17.6,trunk:-17.8,wr:4.6,cl:2.8,nd:1.4,td:.6,bp:-3.4},    // SUV
  {belt:10.2,roof:16.4,hood:8.8,ws:3.6,re:-12.8,rb:-17.4,trunk:-17.6,td:.5,bp:-3.6,handles:[3,-6]},        // hatchback
  {belt:9.4,roof:14.6,hood:7.4,ws:1.2,re:-8.4,rb:-15.4,trunk:-16,nd:1.9,cl:2,seams:[-1.8,7.4],handles:[2.6]}, // coupe
];
const PAINTS=['#b9bec4','#1f2a36','#8b0f14','#f2f2ef','#1b1c1e','#355571','#5f6469','#2e4a3a'];
Object.assign(BUILD,{
  car(p,v){auto(p,Object.assign({paint:PAINTS[v%8]},AUTO_TYPES[v%4]));},
  taxi(p){auto(p,{paint:'#f2b705'});p.add(new THREE.CapsuleGeometry(1.1,4,4,10),'#fbfbf6',-2.5,16.9,0,0,0,HP);vBox(p,4.6,.9,2.32,'#222222',-2.5,16.9,0);vBox(p,1,.5,1,'#222222',-2.5,15.9,0);
    for(const s of[-1,1])for(let i=0;i<8;i++)vBox(p,1.6,.7,.12,i%2?'#1b1b1b':'#f2b705',-11+i*2.6,6.6,s*9.76);},
  cab(p){auto(p,{paint:'#121416',belt:10.4,roof:20.4,hood:9.4,ws:5.4,re:-10.2,rb:-15.6,trunk:-16.4,nose:9.6,round:1,ly:7.6,grille:7,wr:4.3,bp:-2.4});
    vBox(p,.6,3,6.4,VCHROME,19.25,6.2,0);p.add(new THREE.CapsuleGeometry(.9,2.6,4,10),VAMBER,1.6,21.1,0,0,0,HP);},
  bus(p){const g0=p.g0;p.g0=.7;const S=new THREE.Shape(),ar=6.3,al=Math.asin(3.2/ar);S.moveTo(-32,2.6);
    for(const cx of[-20,19]){S.lineTo(cx-ar*Math.cos(al),2.6);S.absarc(cx,5.8,ar,Math.PI+al,-al,true);}
    S.lineTo(31.6,2.6);S.lineTo(32.2,9.5);S.lineTo(26,11);S.lineTo(24.4,20.4);S.quadraticCurveTo(24,22,22,22);S.lineTo(-30.5,22);S.quadraticCurveTo(-32,22,-32,20.5);S.lineTo(-32,2.6);
    vExt(p,S,24,'#f4b400',1.2);p.g0=g0;
    for(const s of[-1,1]){const z=s*12.05;vBox(p,51,5.2,.3,VTINT,-4,16.8,z);for(let x=-28;x<=22;x+=5.8)vBox(p,1,5.4,.4,'#f4b400',x,16.8,z);
      vBox(p,62,.7,.3,VBLACK,0,9.4,z);vBox(p,62,.7,.3,VBLACK,0,12.6,z);vBox(p,55,.6,.3,VBLACK,-3,20.1,z);}
    vBox(p,.4,6.8,20,VTINT,25.1,16.2,0,.15);vBox(p,.4,1.6,14,VBLACK,32.4,6.2,0);vBox(p,3,1.3,24.4,'#1c1d1f',31.5,3.6,0);vBox(p,3,1.3,24.4,'#1c1d1f',-31.8,3.6,0);
    for(const s of[-1,1]){p.add(new THREE.SphereGeometry(1,10,8),VHEAD,32.1,7.6,s*8.5,0,0,0,.5,1.1,1.1);p.add(new THREE.SphereGeometry(1,10,8),VTAIL,-32.1,8,s*9.5,0,0,0,.4,1,1);
      p.add(new THREE.SphereGeometry(1,10,8),'#d32f2f',23.5,21.6,s*7,0,0,0,.9,.9,.9);vBox(p,2.2,2.2,.3,'#d32f2f',10,10,s*12.6);}
    for(const s of[-1,1])vBox(p,.4,7,7.5,VTINT,-32.15,15.4,s*5.2);vBox(p,.35,15,.5,VBLACK,-32.2,10.5,0);vBox(p,.35,.5,19,VBLACK,-32.2,11.4,0);vBox(p,.4,2.4,10,VPLATE,-32.2,5.4,0);
    for(const x of[-20,19])for(const s of[-1,1])vWheel(p,x,s*10.4,5.4,3.6,s);},
  dbus(p){const g0=p.g0;p.g0=.7;const R='#c8102e',S=new THREE.Shape(),ar=6.2,al=Math.asin(3/ar);S.moveTo(-32,2.6);
    for(const cx of[-20,21]){S.lineTo(cx-ar*Math.cos(al),2.6);S.absarc(cx,5.6,ar,Math.PI+al,-al,true);}
    S.lineTo(31,2.6);S.quadraticCurveTo(32.4,2.8,32.2,6);S.lineTo(32,36);S.quadraticCurveTo(31.8,40,27.5,40);S.lineTo(-27.5,40);S.quadraticCurveTo(-32,40,-32,36);S.lineTo(-32,2.6);
    vExt(p,S,24,R,1.4);p.g0=g0;
    for(const s of[-1,1]){const z=s*12.05;for(const[y,h]of[[14.5,6.2],[31.5,6.2]]){vBox(p,58,h,.3,VTINT,0,y,z);for(let x=-27;x<=27;x+=6.75)vBox(p,1.1,h+.2,.4,R,x,y,z);}
      vBox(p,64,1.4,.3,'#efe6d0',0,22.5,z);vBox(p,62,.5,.3,'#6b0a18',0,9.6,z);}
    for(const y of[14.5,31.5])vBox(p,.4,6.2,19,VTINT,32.35,y,0);vBox(p,.4,2.6,14,VBLACK,32.35,24.8,0);vBox(p,.42,1.8,12,'#ffd54f',32.4,24.8,0);
    vBox(p,.5,2,10,VCHROME,32.5,5.2,0);vBox(p,3,1.2,24.6,'#1c1d1f',31.6,3.2,0);
    for(const s of[-1,1]){p.add(new THREE.SphereGeometry(1,10,7),VHEAD,32.4,6.5,s*9.3,0,0,0,.4,1.1,1.1);p.add(new THREE.SphereGeometry(1,10,8),VTAIL,-32.2,7,s*10,0,0,0,.4,1.2,1);}
    vBox(p,.4,6,17,VTINT,-32.35,31.5,0);vBox(p,.4,4,14,'#7a0b1c',-32.35,16,0);for(let y=13.8;y<18.6;y+=1)vBox(p,.45,.35,13,'#2a0a10',-32.4,y,0);vBox(p,.4,1.6,5,VPLATE,-32.4,8.6,0);
    for(const x of[-20,21])for(const s of[-1,1])vWheel(p,x,s*10.4,5.2,3.6,s,'#9aa1a8');},
  fire(p){const g0=p.g0;p.g0=.75;const Rd='#c1121f',S=new THREE.Shape();S.moveTo(13,3.2);S.lineTo(30.4,3.2);S.quadraticCurveTo(30.8,8,30.2,13);S.lineTo(28,22);S.quadraticCurveTo(27.4,23.4,25.6,23.4);S.lineTo(13,23.4);S.lineTo(13,3.2);
    vExt(p,S,24,Rd,1);const B=new THREE.Shape();B.moveTo(-30,3.2);B.lineTo(12.6,3.2);B.lineTo(12.6,19);B.lineTo(-29,19);B.quadraticCurveTo(-30,19,-30,18);B.lineTo(-30,3.2);vExt(p,B,24,Rd,1);p.g0=g0;
    vBox(p,.4,7,19,VTINT,29.1,17.8,0,-.24);for(const s of[-1,1]){vBox(p,11,6.5,.3,VTINT,20.6,17.4,s*12.05);vBox(p,.9,12,.4,Rd,16.4,15,s*12.1);}
    for(const s of[-1,1]){const z=s*12.08;for(let x=-26;x<=6;x+=8){vBox(p,7,10,.25,'#c9ced4',x,10.5,z);for(let y=6.5;y<15;y+=1.4)vBox(p,6.8,.18,.3,'#9aa1a8',x,y,z);}
      vBox(p,60,1.3,.3,'#f2f2f2',0,6,z);vBox(p,60,.8,.3,'#ffd54f',0,4.6,z);}
    vBox(p,.6,4,18,VCHROME,30.9,6,0);vBox(p,2.4,1.6,25,VCHROME,30.6,3,0);
    for(const s of[-1,1]){p.add(new THREE.SphereGeometry(1,10,8),VHEAD,30.7,10.5,s*9,0,0,0,.4,1,1);vBox(p,2.4,1.4,4,s>0?'#ff1744':'#ff5252',24,24.4,s*6);vBox(p,1.6,1.4,.3,'#ff1744',29,12,s*12.1);}
    vBox(p,2.4,1.4,6,'#ffffff',24,24.4,0);
    for(const s of[-1,1])vBox(p,40,1,1,VCHROME,-8,21.6,s*6);for(let x=-27;x<=11;x+=3)vBox(p,.6,.6,12,'#b0b6bd',x,21.6,0);for(const s of[-1,1])vBox(p,1,3,1,VCHROME,-26,19.5,s*6),vBox(p,1,3,1,VCHROME,8,19.5,s*6);
    for(const x of[-21,-11,21])for(const s of[-1,1])vWheel(p,x,s*10.4,5.3,3.6,s,'#c9ced4');},
  garbage(p){const g0=p.g0;p.g0=.6;const C=new THREE.Shape();C.moveTo(12,3);C.lineTo(26.4,3);C.quadraticCurveTo(26.8,8,26.2,12);C.lineTo(24.6,20.4);C.quadraticCurveTo(24.2,21.6,22.6,21.6);C.lineTo(12,21.6);C.lineTo(12,3);vExt(p,C,23,'#f2f2ef',1);
    const B=new THREE.Shape();B.moveTo(-26,4);B.lineTo(11.4,4);B.lineTo(11.4,22);B.quadraticCurveTo(11.4,24.5,8.4,24.5);B.lineTo(-22,24.5);B.quadraticCurveTo(-26.4,24.5,-26.4,20);B.lineTo(-26,4);vExt(p,B,24,'#2e7d4f',1.2);p.g0=g0;
    vBox(p,.4,6.5,18,VTINT,25.5,16.6,0,-.2);for(const s of[-1,1]){vBox(p,9,6,.3,VTINT,18.4,16.6,s*11.55);for(let x=-22;x<=8;x+=5)vBox(p,.6,18,.3,'#25653f',x,13.5,s*12.06);vBox(p,36,1,.3,'#f2b705',-7.5,6.5,s*12.06);}
    vBox(p,1.2,15,22,'#24583a',-26.6,11,0);vBox(p,2.4,1.6,24,'#3a3d40',26.2,3,0);
    for(const s of[-1,1]){p.add(new THREE.SphereGeometry(1,10,8),VHEAD,26.4,9,s*8.4,0,0,0,.4,1,1);vBox(p,2,1.2,2,VAMBER,22,22.2,s*7);p.add(new THREE.SphereGeometry(1,8,6),VTAIL,-27.3,6,s*9.5,0,0,0,.4,1,1);}
    for(const x of[-17,-7,18])for(const s of[-1,1])vWheel(p,x,s*10,5,3.6,s);},
  icecream(p){const g0=p.g0;p.g0=.7;const S=new THREE.Shape(),ar=5.2,al=Math.asin(2.5/ar);S.moveTo(-21.6,2.4);
    for(const cx of[-12.5,13]){S.lineTo(cx-ar*Math.cos(al),2.4);S.absarc(cx,4.6,ar,Math.PI+al,-al,true);}
    S.lineTo(21,2.4);S.quadraticCurveTo(22.2,2.8,22,6.5);S.lineTo(21.4,10.4);S.lineTo(15.4,21);S.quadraticCurveTo(14.6,22.6,12.5,22.6);S.lineTo(-20,22.6);S.quadraticCurveTo(-21.8,22.6,-21.8,20.8);S.lineTo(-21.6,2.4);
    vExt(p,S,22,'#fbfbf8',1.2);p.g0=g0;
    vBox(p,.4,7.5,17,VTINT,18.6,15.8,0,-.53);for(const s of[-1,1]){const z=s*11.05;vBox(p,5,6.5,.3,VTINT,13,15,z);vBox(p,40,1.6,.3,'#f48fb1',-1,8,z);vBox(p,40,1,.3,'#81d4fa',-1,6.2,z);}
    vBox(p,15,8.5,.4,'#3b3f44',-6,12.4,11.1);vBox(p,16,.8,3,'#fbfbf8',-6,11.4,12.4);vBox(p,17,1.2,4.6,'#f48fb1',-6,21.4,13);
    p.cyl(2.6,.4,8,12,'#d9a066',-8,22.6,0);p.add(new THREE.SphereGeometry(3.2,14,10),'#ffc1d9',-8,31.6,0);p.add(new THREE.SphereGeometry(3,14,10),'#fff3c4',-8,34.6,0);p.add(new THREE.SphereGeometry(.9,8,6),'#e53935',-8,37.8,0);
    for(const s of[-1,1]){p.add(new THREE.SphereGeometry(1,10,8),VHEAD,21.8,8,s*7.4,0,0,0,.45,1,1.3);p.add(new THREE.SphereGeometry(1,8,6),VTAIL,-22,8,s*8.5,0,0,0,.4,1,1);}
    vBox(p,1.8,1.4,22.4,'#3a3d40',21.6,3.2,0);
    for(const x of[-12.5,13])for(const s of[-1,1])vWheel(p,x,s*9.4,4.4,3.2,s);},
});
VARIANTS.car=8;


/* ================= people, dogs and plants: rebuilt with smooth, detailed shapes ================= */
const _lc=new THREE.Color(),_lc2=new THREE.Color();
// a lumpy, leafy blob with its own light-to-dark shading baked in
function leafBlob(p,r,x,y,z,top,bot,seed,sy=.9,seg=12){const g=new THREE.SphereGeometry(1,seg,Math.round(seg*.7)),P=g.attributes.position,C=new Float32Array(P.count*3);
  const t=new THREE.Color(top),b=new THREE.Color(bot);
  for(let i=0;i<P.count;i++){const vx=P.getX(i),vy=P.getY(i),vz=P.getZ(i);
    const n=1+.1*Math.sin(vx*4.1+seed)*Math.cos(vz*3.7+seed*1.7)+.06*Math.sin(vy*5.3+seed*2.3)+.025*Math.sin((vx+vz)*11+seed)+.02*Math.sin((vx-vy)*13+seed);
    P.setXYZ(i,vx*n*r,vy*n*r*sy,vz*n*r);
    _lc.copy(b).lerp(t,clamp(.5+vy*.55+.12*Math.sin(vx*11+vz*13+seed),0,1));const sp=.82+.32*hash(i,seed|0);C[i*3]=_lc.r*sp;C[i*3+1]=_lc.g*sp;C[i*3+2]=_lc.b*sp;}
  g.setAttribute('color',new THREE.BufferAttribute(C,3));g.computeVertexNormals();p.add(g,null,x,y,z);}
// a tapering limb from point a to point b
function limb(p,a,b,r0,r1,c,seg=6){const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),L=d.length(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  const g=new THREE.CylinderGeometry(r1,r0,L,seg);g.translate(0,L/2,0);p.addQ(g,c,new THREE.Vector3(a[0],a[1],a[2]),q);}
function caps(p,a,b,r,c,seg=5){const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),L=d.length(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
  const g=new THREE.CapsuleGeometry(r,Math.max(.01,L),2,seg);p.addQ(g,c,new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),q);}
const SKIN=['#f1c9a5','#c68642','#8d5524','#ffdfc4','#e0ac69','#a8754f'],HAIR=['#2b1d14','#151515','#c9a35a','#6d4c41','#8a3b1c','#3a2a20'];
const SHIRT=['#c62828','#1e5aa8','#2e7d32','#f2c230','#6a3d9a','#e07020','#0097a7','#d94f86'],PANTS=['#2f3b45','#3e2c22','#20304f','#5b5f66','#2a2a2a','#6d5b45'];
Object.assign(BUILD,{
  person(p,v){const sk=SKIN[v%6],hr=HAIR[(v*3+1)%6],sh=SHIRT[v],pn=PANTS[(v*5)%6],skirt=v===1||v===6,coat=v===2,g0=p.g0;p.g0=0;
    // legs and shoes (facing +x)
    for(const s of[-1,1]){const z=s*1.05;
      if(!skirt)limb(p,[0,1.1,z],[0,7.6,z*.9],.72,.92,pn,5);else limb(p,[0,1.1,z],[0,6.6,z*.8],.55,.62,sk,5);
      p.add(new THREE.SphereGeometry(1,6,4),'#22262b',.55,.75,z,0,0,0,1.45,.7,.82);}
    if(skirt)p.add(new THREE.CylinderGeometry(1.6,2.7,3.6,10),pn,0,7.6,0);
    // hips and torso
    p.add(new THREE.SphereGeometry(1,8,5),skirt?pn:pn,0,8.2,0,0,0,0,1.25,.8,1.95);
    p.add(new THREE.CapsuleGeometry(1.6,2.6,2,8),coat?'#7a5a3a':sh,0,10.9,0,0,0,0,.95,1,1.38);
    if(coat){for(const s of[-1,1])vBox(p,.25,4.6,1.2,'#5e4229',1.42,10.2,s*.85);p.add(new THREE.CylinderGeometry(1.9,2.3,2.4,10),'#7a5a3a',0,7.6,0);}
    if(v===3)p.add(new THREE.CapsuleGeometry(1.15,1.6,2,8),'#2e5b8a',-1.85,11,0,0,0,0,.8,1,1.05);       // backpack
    // arms and hands, swinging a little
    for(const s of[-1,1]){const z=s*2.35,sw=s*.6;p.add(new THREE.SphereGeometry(.75,6,4),coat?'#7a5a3a':sh,0,12.55,s*2.05);caps(p,[.1,12.6,z],[sw*.6,10.2,z*1.05],.52,coat?'#7a5a3a':sh,6);caps(p,[sw*.6,10.2,z*1.05],[sw,8.2,z],.44,sk,6);
      p.add(new THREE.SphereGeometry(.55,5,4),sk,sw,7.8,z);}
    // neck, head, face, hair
    p.add(new THREE.CylinderGeometry(.55,.62,1,8),sk,0,13.4,0);
    p.add(new THREE.SphereGeometry(1.55,10,7),sk,.05,14.95,0,0,0,0,1,1.08,.98);
    p.add(new THREE.SphereGeometry(.28,4,3),sk,1.55,14.8,0);
    for(const s of[-1,1]){p.add(new THREE.SphereGeometry(.17,4,3),'#1a1a1a',1.38,15.25,s*.55);p.add(new THREE.SphereGeometry(.3,4,3),sk,0,14.9,s*1.52);}
    const hair=new THREE.SphereGeometry(1.68,10,5,0,TAU,0,v%2?1.75:1.45);p.add(hair,hr,-.12,15.2,0,0,0,.35);
    if(v%2)p.add(new THREE.SphereGeometry(1,6,5),hr,-1.2,14.2,0,0,0,0,.8,1.3,1.2);                     // longer hair at the back
    if(v===5){p.add(new THREE.SphereGeometry(1.72,12,7,0,TAU,0,1.3),'#1e5aa8',-.05,15.4,0);p.add(new THREE.CylinderGeometry(1.4,1.4,.25,12),'#1e5aa8',1.3,16.05,0,0,0,-.2,1,1,.9);}
    p.g0=g0;},
  dog(p,v){const c=['#c8955c','#f1ede4','#4a3b33'][v],c2=['#e9c9a0','#f7f4ee','#8a6e5a'][v],ear=v===1?'#3a3a3a':shade(c,-.25),g0=p.g0;p.g0=0;
    p.add(new THREE.CapsuleGeometry(2.6,6.4,4,14),c,-.4,7.6,0,0,0,HP,1,1,.92);                         // body
    p.add(new THREE.SphereGeometry(2.6,12,9),c2,3.6,7.2,0,0,0,0,.9,.95,.85);                           // chest
    if(v===1)for(const[x,z]of[[-2,2.2],[1,-2.3],[-4.2,-1.2]])p.add(new THREE.SphereGeometry(1.1,8,6),'#2b2b2b',x,8.6,z,0,0,0,1.2,.6,.4);
    for(const[x,z]of[[3.4,1.35],[3.4,-1.35],[-4.2,1.35],[-4.2,-1.35]]){limb(p,[x,5.8,z],[x+.2,.6,z],.82,.6,c,8);p.add(new THREE.SphereGeometry(.75,6,4),c2,x+.6,.55,z,0,0,0,1.3,.6,1);}
    caps(p,[4.2,9.4,0],[5.6,11.6,0],1.4,c,9);                                                         // neck
    p.add(new THREE.SphereGeometry(2.2,14,10),c,6.6,12.6,0,0,0,0,1.1,1,.95);                          // head
    p.add(new THREE.CapsuleGeometry(1.05,1.8,3,10),c2,8.7,11.7,0,0,0,HP,1,1,.95);                    // muzzle
    p.add(new THREE.SphereGeometry(.55,8,6),'#151515',9.85,12.2,0);
    for(const s of[-1,1]){p.add(new THREE.SphereGeometry(.34,8,6),'#151515',7.9,13.4,s*1.05);
      p.add(new THREE.SphereGeometry(1,10,7),ear,5.6,12.6,s*2.05,s*.3,0,.35,.55,1.45,.35);}
    p.add(new THREE.TorusGeometry(1.55,.32,6,14),'#d32f2f',4.9,10.4,0,0,HP,-.8);
    caps(p,[-7.4,8.4,0],[-9.6,11.6,0],.55,c,7);caps(p,[-9.6,11.6,0],[-9.2,13.4,0],.45,c2,7);       // tail
    p.g0=g0;},
  tree(p,v){const g0=p.g0;p.g0=0;
    if(v<2){const bark=['#5a4535','#6a5240'][v],top=['#7fae4a','#8fb85a'][v],bot=['#2f5a26','#3b6430'][v];
      limb(p,[0,0,0],[0,15,0],2.6,1.6,bark,8);limb(p,[0,12,0],[5,20,2],1.3,.6,bark,6);limb(p,[0,13,0],[-5,20,-1.5],1.2,.6,bark,6);limb(p,[0,14,0],[1,22,-4],1.1,.5,bark,6);
      p.add(new THREE.CylinderGeometry(3.4,2.7,1.2,10),'#4b3a2d',0,.6,0);
      [[0,25,0,10.5],[6.5,22,3,7.5],[-6.5,22.5,-3,8],[2.5,30,-3.5,7.5],[-3.5,29,4,7],[5,27,-6,6],[-2,19.5,6,6.5],[-6,26,5,5.5]].forEach(([x,y,z,r],i)=>leafBlob(p,r,x,y,z,top,bot,i*1.7+v*5));}
    else{const top=['#4f7d4f','#5a8a52'][v-2],bot=['#1f3d26','#264a2b'][v-2];limb(p,[0,0,0],[0,10,0],2,1.5,'#4e3b2e',7);
      for(let i=0;i<5;i++){const r=12.5-i*2.2,y=10+i*5.6,g=new THREE.ConeGeometry(r,9,11,2),P=g.attributes.position,C=new Float32Array(P.count*3),t=new THREE.Color(top),b=new THREE.Color(bot);
        for(let k=0;k<P.count;k++){const px=P.getX(k),py=P.getY(k),pz=P.getZ(k),a=Math.atan2(pz,px),j=py<-4?1+.14*Math.sin(a*9+i):1;P.setXYZ(k,px*j,py,pz*j);
          _lc.copy(b).lerp(t,clamp((py+4.5)/9*.5+i*.12,0,1));C[k*3]=_lc.r;C[k*3+1]=_lc.g;C[k*3+2]=_lc.b;}
        g.setAttribute('color',new THREE.BufferAttribute(C,3));g.computeVertexNormals();p.add(g,null,0,y+4.5,0);}}
    p.g0=g0;},
  sakura(p){const g0=p.g0;p.g0=0;const bark='#4a3530';limb(p,[0,0,0],[0,13,0],2.4,1.5,bark,8);limb(p,[0,11,0],[6,19,2],1.2,.5,bark,6);limb(p,[0,12,0],[-6,19,-2],1.2,.5,bark,6);limb(p,[0,12,0],[1,21,-5],1,.45,bark,6);
    [[0,24,0,10],[7,21,3,7.5],[-7,21.5,-3,8],[2.5,29,-3.5,7],[-3.5,28,4,7],[5,26,-6,6],[-3,19,6,6]].forEach(([x,y,z,r],i)=>leafBlob(p,r,x,y,z,'#fbe3ea','#d98aa5',i*2.1+3,.85,10));
    p.g0=g0;},
  bush(p,v){const g0=p.g0;p.g0=0;const top=['#7aa84a','#86b25a'][v],bot=['#2f5626','#38602d'][v];
    [[0,7,0,7.5],[-5.5,5.5,2.5,6],[5.5,5.5,-2,6],[2,7.5,5,5.2],[-3,8.5,-4,5.2],[4,4.5,4,4.5]].forEach(([x,y,z,r],i)=>leafBlob(p,r,x,y,z,top,bot,i*2.3+v*7,.82,9));
    if(v)for(let i=0;i<9;i++){const a=i*2.4,h=hash(i,4);p.add(new THREE.SphereGeometry(.7,5,4),i%2?'#f8f3f6':'#e86f9c',Math.cos(a)*6.5*h+1,8+h*4,Math.sin(a)*6.5*h);}
    p.g0=g0;},
  flower(p,v){const g0=p.g0;p.g0=0;const pts=[[2.2,0],[2.6,.4],[3.6,5.6],[4.3,5.8],[4.3,6.6],[3.7,6.6],[3.4,6.2],[0,6.2]].map(([x,y])=>new THREE.Vector2(x,y));
    p.add(new THREE.LatheGeometry(pts,12),'#b8643e');p.add(new THREE.CylinderGeometry(3.4,3.4,.3,12),'#3d2a1d',0,6.1,0);
    const pc=['#e9558c','#f2c230','#9b6ad6'][v],cc=['#f7d84a','#7a3a10','#f7d84a'][v];
    for(let i=0;i<5;i++){const a=i/5*TAU+.4,r=i?1.8:0,x=Math.cos(a)*r,z=Math.sin(a)*r,h=10.5+hash(i,v)*2.8;
      limb(p,[x*.3,6.2,z*.3],[x,h,z],.18,.14,'#3f7a33',4);
      p.add(new THREE.SphereGeometry(1,6,4),'#4c8f3c',x*.8+.6,7.6+hash(i,3)*2,z*.8,0,a,.5,1.1,.25,.55);
      for(let k=0;k<5;k++){const b=k/5*TAU;p.add(new THREE.SphereGeometry(.62,6,4),pc,x+Math.cos(b)*.7,h+.1,z+Math.sin(b)*.7,0,-b,0,1.1,.35,.75);}
      p.add(new THREE.SphereGeometry(.38,6,4),cc,x,h+.32,z);}
    p.g0=g0;},
});
VARIANTS.person=8;


/* ================= signature homes, rebuilt: DC rowhouse, Chicago bungalow, Chicago greystone three-flat ================= */
const BGLASS='#3a4f5c',BGLASS2='#465d6b',BART='#c98a3a',BART2='#4f7f5a';
for(const c of[BGLASS,BGLASS2,BART,BART2])GLASSY.add(c);
/* box whose vertex colours darken toward the ground (weathering / bounce shadow) */
function gBox(p,w,h,d,c,x=0,y=0,z=0,ry=0,ao=.2){const g=new THREE.BoxGeometry(w,h,d).toNonIndexed(),P=g.attributes.position,C=new Float32Array(P.count*3),col=new THREE.Color(c);
  for(let i=0;i<P.count;i++){const t=(P.getY(i)+h/2)/h,f=1-ao*(1-t)*(1-t)-(t>.97?0:0);C[i*3]=col.r*f;C[i*3+1]=col.g*f;C[i*3+2]=col.b*f;}
  g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('aGloss',new THREE.BufferAttribute(new Float32Array(P.count),1));
  p.add(g,null,x,y+h/2,z,0,ry);}
/* place a centred box in a facade's local frame: ox along the facade, oy up, oz outward */
function fBox(p,F,ox,oy,oz,w,h,d,c){const s=Math.sin(F.r),co=Math.cos(F.r);p.add(new THREE.BoxGeometry(w,h,d),c,F.x+ox*co+oz*s,oy,F.z-ox*s+oz*co,0,F.r);}
function fPl(p,F,ox,oy,oz,w,h,c){const s=Math.sin(F.r),co=Math.cos(F.r);p.add(new THREE.PlaneGeometry(w,h),c,F.x+ox*co+oz*s,oy,F.z-ox*s+oz*co,0,F.r);}
/* a real window: frame, dark reflective glass, sash bars, stone sill and head; some have blinds or warm curtains */
function bWin(p,F,ox,y,w,h,o={}){const fr=o.fr||'#f2efe8',gl=o.gl||BGLASS,cy=y+h/2;
  fBox(p,F,ox,cy,.15,w+.9,h+.9,.5,fr);
  fPl(p,F,ox,cy,.41,w,h,gl);
  const k=o.seed||0,m=(Math.sin(k*12.9898)*43758.5)%1,r=Math.abs(m);
  if(r<.3)fPl(p,F,ox,y+h*.78,.43,w,h*.44,['#efe4cc','#e9dcc2','#d9cbb0'][(r*10|0)%3]);       // blinds pulled half down
  else if(r<.45)fPl(p,F,ox,cy,.43,w*.3,h,'#c9b48f');
  if(o.mull!==false){fPl(p,F,ox,y+h*(o.rail||.55),.45,w,.32,fr);if(w>4.4)fPl(p,F,ox,cy,.45,.3,h,fr);}
  if(o.art){fPl(p,F,ox,y+h+.9,.41,w,1.6,o.art);fBox(p,F,ox,y+h+1.9,.15,w+.9,.4,.5,fr);}
  if(o.st){fBox(p,F,ox,y-.35,.65,w+1.6,.7,1.4,o.st);
    if(o.head==='hood'){fBox(p,F,ox,y+h+(o.art?2.8:.9),.6,w+2.2,1.3,1.3,o.st);fBox(p,F,ox,y+h+(o.art?3.6:1.7),.5,w+1.2,.4,1,o.st);}
    else if(o.head!=='none')fBox(p,F,ox,y+h+(o.art?2.6:.95),.45,w+1.4,1.1,1,o.st);}}
/* polygonal bay (half octagon) sitting on a facade: returns the three outward faces */
function bBay(p,cx,cz,r,y0,h,c,ao=.18){const g=new THREE.CylinderGeometry(r,r,h,8,1).toNonIndexed().rotateY(Math.PI/8),P=g.attributes.position,C=new Float32Array(P.count*3),col=new THREE.Color(c);
  for(let i=0;i<P.count;i++){const t=(P.getY(i)+h/2)/h,f=1-ao*(1-t)*(1-t);C[i*3]=col.r*f;C[i*3+1]=col.g*f;C[i*3+2]=col.b*f;}
  g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('aGloss',new THREE.BufferAttribute(new Float32Array(P.count),1));
  p.add(g,null,cx,y0+h/2,cz);const a=r*Math.cos(Math.PI/8),fw=2*r*Math.sin(Math.PI/8);
  return[-1,0,1].map(i=>{const t=i*Math.PI/4;return{x:cx+Math.sin(t)*a,z:cz+Math.cos(t)*a,r:t,w:fw};});}
/* octagonal band (cornice, sill course) around a bay */
function bRing(p,cx,cz,r,y,h,c){p.add(new THREE.CylinderGeometry(r,r,h,8,1).rotateY(Math.PI/8),c,cx,y+h/2,cz);}
function bSteps(p,x,z0,w,n,rise,run,c,side){for(let i=0;i<n;i++)p.box(w,rise*(n-i),run,c,x,0,z0+i*run+run/2);
  if(side)for(const s of[-1,1])p.box(1.2,rise*n+1.2,run*n,side,x+s*(w/2+.6),0,z0+run*n/2);}
function bRail(p,x,y0,z0,y1,z1,c){const L=Math.hypot(y1-y0,z1-z0),a=Math.atan2(y1-y0,z1-z0);
  p.add(new THREE.BoxGeometry(.35,.35,L),c,x,(y0+y1)/2+3,(z0+z1)/2,-a,0,0);
  for(const[yy,zz]of[[y0,z0],[y1,z1],[(y0+y1)/2,(z0+z1)/2]])p.box(.3,3,.3,c,x,yy,zz);}

Object.assign(BUILD,{
  /* ---------- Washington DC Victorian rowhouse: painted brick, three-sided turret bay, iron stoop, bracketed cornice ---------- */
  dcrow(p,v){const c=['#e9a3a0','#9fc4e0','#ecd89a','#a9d6b5','#cfb0e0','#f0b98f'][v],trim=['#f7f4ee','#f7f4ee','#4d5b52','#f7f4ee','#f7f4ee','#5b3b2b'][v],
      sl='#4f5862',base='#8a7466',iron='#1d2024',fz=17,g0=p.g0;p.g0=0;
    gBox(p,24,33,38,c,0,0,-2);                                    // main body
    p.box(24.2,5,.6,base,0,0,fz+.05);                              // rough stone raised basement
    p.box(24.8,.9,1.2,shade(base,.2),0,5,fz+.3);                   // water table
    // turret bay
    const B=bBay(p,5,fz,6.4,5,28,c);bRing(p,5,fz,6.4,0,5,base);
    for(const y of[13.6,23.4])bRing(p,5,fz,6.75,y,.7,trim);
    bRing(p,5,fz,7.2,32.2,1.6,trim);bRing(p,5,fz,7.6,33.8,.6,shade(trim,-.15));
    p.add(new THREE.CylinderGeometry(3.4,7.2,6,8,1).rotateY(Math.PI/8),sl,5,37.4,fz);        // mansard cap
    p.add(new THREE.ConeGeometry(3.4,3.2,8).rotateY(Math.PI/8),shade(sl,-.15),5,42,fz);p.cyl(.18,.18,2.6,4,iron,5,43.3,fz);
    B.forEach((F,i)=>{for(const[f,y]of[[0,7],[1,16.4],[2,25.8]])bWin(p,F,0,y,F.w-1.6,f===2?5.2:6.4,{fr:trim,st:trim,head:'none',seed:v*31+i*7+f,mull:true,rail:.62});});
    // entrance side
    const E={x:-6,z:fz,r:0};
    fBox(p,E,0,10.3,.2,6.6,10.6,.4,trim);fBox(p,E,0,9.3,.42,4.4,8.4,.1,['#2b1d16','#5a1e1e','#1f3a2c','#2b1d16','#1d2c45','#2b1d16'][v]);
    fPl(p,E,0,14.6,.43,4.4,1.4,BGLASS);fBox(p,E,0,16.3,1.1,8,1,2.4,trim);fBox(p,E,0,17,1.1,8.6,.5,2.8,shade(trim,-.1));
    for(const s of[-1,1])fBox(p,E,s*3.6,15.5,1.6,.7,1.4,1,trim);                    // door-hood brackets
    bWin(p,E,0,19,4.4,6.4,{fr:trim,st:trim,head:'hood',seed:v*5+2});
    bWin(p,E,0,27.6,4.4,4.6,{fr:trim,st:trim,head:'hood',seed:v*5+3});
    fPl(p,E,0,2.6,.62,3.4,2.4,'#2a3036');                                           // basement window
    // stoop with iron railings
    bSteps(p,-6,fz,5.2,5,1,1.3,shade(base,.1));
    for(const s of[-1,1])bRail(p,-6+s*2.8,5,fz,0,fz+6.5,iron);
    // bracketed cornice across the flat front
    p.box(13.2,2.2,2.2,trim,-5.8,30.8,fz+.4);p.box(14,.7,3,shade(trim,-.12),-5.8,33,fz+.6);
    for(const x of[-11.6,-8.4,-5.2,-2])p.box(.9,1.6,1.6,trim,x,29.2,fz+.6);
    p.box(24,1.4,38,'#5a5d61',0,33,-2);p.box(24.2,1.6,.6,shade(c,-.08),0,33,-20.8);       // roof & rear parapet
    for(const s of[-1,1]){p.box(1,2,38,shade(c,-.1),s*11.6,33,-2);}
    p.box(3.4,7,3,'#9c5a44',-9.6,33,-12);p.box(4,.6,3.6,'#7a7672',-9.6,40,-12);           // chimney
    p.box(2.4,1.4,2.6,'#c7cbcf',4,34.4,-10);                                              // roof vent
    // rear: windows + small yard fence
    const R={x:0,z:-21,r:Math.PI};for(const y of[8,19])for(const ox of[-5,5])bWin(p,R,ox,y,4,5.6,{fr:'#e9e6df',seed:v+ox+y,mull:false});
    // front garden: low iron fence + strip of lawn
    p.box(10.6,.2,5.6,'#6b8f4a',5,0,fz+3.2);
    p.box(.35,.35,6,iron,10.6,3,fz+3);p.box(10.6,.35,.35,iron,5.3,3,fz+6.1);
    for(const x of[.2,5.3,10.6])p.box(.4,3.4,.4,iron,x,0,fz+6.1);
    p.g0=g0;},

  /* ---------- Chicago brick bungalow: raised basement, angled front bay with art glass, limestone trim, deep hip roof, dormer ---------- */
  bungalow(p,v){const b=['#9a4c34','#b3683f','#7d3d2c','#a35b3e'][v],ls='#ddd2bd',rf=['#3f3b39','#5a3c30','#3d464c','#4f4b46'][v],
      fz=18,g0=p.g0;p.g0=0;
    gBox(p,36,4.5,42,shade(b,-.12),0,0,-3,0,.25);                 // basement
    gBox(p,36,12.5,42,b,0,4.5,-3,0,.12);                           // main floor
    p.box(36.8,1,42.8,ls,0,4.2,-3);                               // limestone water table
    p.box(36.6,.7,42.6,ls,0,8,-3);                                // sill course
    // three-sided bay
    const B=bBay(p,-6,fz,8.2,4.5,12.5,b,.12);bRing(p,-6,fz,8.2,0,4.5,shade(b,-.12));
    bRing(p,-6,fz,8.7,4.2,1,ls);bRing(p,-6,fz,8.6,8,.7,ls);bRing(p,-6,fz,8.9,16.6,.8,ls);
    p.add(new THREE.CylinderGeometry(4.5,9.8,3.2,8,1).rotateY(Math.PI/8),rf,-6,19,fz);
    const art=[BART,BART2,BART,BART2][v];
    B.forEach((F,i)=>bWin(p,F,0,8.7,F.w-1.5,4.8,{fr:'#efe9dc',st:null,art,seed:v*9+i,mull:i===1}));
    // entry: limestone steps between brick knee walls, door under arched opening
    const E={x:10.5,z:fz,r:0};
    fBox(p,E,0,9.8,.1,7.6,11.6,.2,ls);fBox(p,E,0,9.6,.25,5.6,10.2,.3,'#4a2e22');fBox(p,E,0,9,.42,4,8.6,.1,'#6b3f26');
    fPl(p,E,.6,10.4,.48,1.8,3.2,BART);fBox(p,E,0,14.8,.35,7.6,1.4,.5,ls);
    bSteps(p,10.5,fz,6,4,1.1,1.6,ls);
    for(const s of[-1,1]){p.box(1.6,5.2,6.4,b,10.5+s*3.8,0,fz+3.2);p.box(2.2,.7,7,ls,10.5+s*3.8,5.2,fz+3.2);}
    bWin(p,{x:16,z:fz,r:0},0,8.7,2.2,4.8,{fr:'#efe9dc',st:ls,head:'none',seed:v,mull:false});
    // side windows (two sides)
    for(const s of[-1,1]){const S={x:s*18,z:0,r:s*Math.PI/2};
      for(const[k,oz]of[[0,-14],[1,-4],[2,8]])bWin(p,S,s*oz*-1,8.7,4.6,5.4,{fr:'#efe9dc',st:ls,head:'flat',seed:v*3+k+s,art:k===1?art:null});
      fPl(p,S,s*-(-9),1.8,.02,3.2,1.8,'#2a3036');}
    // eaves, hip roof, dormer
    p.box(41,.9,47,'#e6dccb',0,16.6,-3);p.box(41.4,1.2,47.4,shade(rf,-.2),0,17.3,-3);
    hip(p,41,47,11,rf,17.8,.22,0,-3);
    gBox(p,13,6,8,b,-3,21.5,10,0,.05);p.box(14,.6,9,'#e6dccb',-3,27.4,10);
    hip(p,15.6,10.6,3.4,rf,27.8,.2,-3,10.2);
    for(const x of[-6.4,-3,.4])bWin(p,{x,z:14,r:0},0,22.6,2.6,3.4,{fr:'#efe9dc',seed:x*7+v,mull:false});
    // chimney + gutters + downspout
    p.box(4,15,3.6,shade(b,-.06),-17,17,-12);p.box(4.6,.8,4.2,ls,-17,32,-12);p.box(2,1,2,'#6b6b6b',-17,32.8,-12);
    p.box(41.6,.6,.6,'#d8d4cc',0,17.2,20.4);p.box(.6,17,.6,'#d8d4cc',18.4,0,18.4);p.box(.6,.6,2.2,'#d8d4cc',18.4,16.6,19.4);
    // back stoop + walk
    p.box(8,3,4,ls,8,0,-26);p.box(3,.2,10,'#c9c4ba',10.5,0,fz+11);
    p.g0=g0;},

  /* ---------- Chicago greystone three-flat: limestone front, full-height bay, rusticated base, cornice, wooden back porches ---------- */
  threeflat(p,v){const st=['#cfc5b0','#d9d0be','#b9b2a5'][v],sd=shade(st,-.18),br=['#a8654a','#b98b5e','#9a5a45'][v],
      fz=20,g0=p.g0;p.g0=0;
    gBox(p,34,41,40,br,0,0,-1,0,.15);                              // common-brick shell
    gBox(p,34.4,41,1.2,st,0,0,fz-.5,0,.22);                        // limestone front
    for(let i=0;i<4;i++)p.plane(34.4,.3,sd,0,1.2+i*1.3,fz+.12);   // rusticated base lines
    p.box(35.2,.9,1.8,sd,0,5,fz+.2);
    for(const y of[16.6,28.6])p.box(34.8,.8,1.4,st,0,y,fz+.2);     // belt courses
    // full-height bay on the right
    const B=bBay(p,7,fz,8.4,0,41,st,.22);
    for(const y of[5,16.6,28.6])bRing(p,7,fz,8.8,y,.8,st);
    B.forEach((F,i)=>{for(let f=0;f<3;f++)bWin(p,F,0,7.4+f*12,F.w-1.8,7.6,{fr:'#ece8df',st:null,seed:v*17+i*3+f,rail:.6});
      bWin(p,F,0,1.4,F.w-2.4,2.4,{fr:'#9a9488',mull:false,seed:i});});
    // entrance: arched stone surround at the top of the stairs
    const E={x:-9,z:fz,r:0};
    fBox(p,E,0,10.2,.3,7.6,10.4,.6,st);fBox(p,E,0,9.6,.62,5,9,.1,'#3c2a20');
    p.add(new THREE.CylinderGeometry(3.8,3.8,.8,10,1,false,-Math.PI/2,Math.PI),st,-9,15.4,fz+.3,Math.PI/2,0,0);
    fBox(p,E,0,9.6,.68,4,7.8,.1,'#5e3b28');fPl(p,E,0,12.4,.75,2.8,2.4,BGLASS2);
    fBox(p,E,0,16.4,.9,8.4,.9,1.6,sd);
    bSteps(p,-9,fz,6.2,5,1,1.25,st,sd);
    for(const f of[1,2])bWin(p,E,0,7.4+f*12,5.4,7.6,{fr:'#ece8df',st:sd,head:'hood',seed:v*13+f});
    bWin(p,{x:-15,z:fz,r:0},0,1.4,2.4,2.4,{fr:'#9a9488',mull:false,seed:3});
    // cornice with brackets + parapet
    p.box(35.6,2.2,2.6,sd,0,40.4,fz+.6);p.box(36.2,.8,3.4,shade(st,-.26),0,42.6,fz+.7);
    for(let i=0;i<7;i++)p.box(1,1.8,2,sd,-15+i*5,38.6,fz+.9);
    bRing(p,7,fz,9.2,40.4,2.2,sd);
    p.box(34,2.6,1,st,0,41,fz-1);
    p.box(34,.8,40,'#4b4b4d',0,41,-1);
    for(const s of[-1,1]){p.box(.8,1.8,40,shade(br,-.1),s*16.6,41,-1);p.box(3.2,6,3.2,shade(br,-.08),s*14.8,41,-8);p.box(3.8,.6,3.8,sd,s*14.8,47,-8);}
    p.box(3,1.6,3,'#b9bec4',2,41.8,-6);
    // side windows (light wells)
    for(const s of[-1,1]){const S={x:s*17,z:-1,r:s*Math.PI/2};for(let f=0;f<3;f++)for(const oz of[-8,6])bWin(p,S,s*-oz,7.4+f*12,3.4,6.2,{fr:'#e6e1d6',st:null,mull:false,seed:f*5+oz+s});}
    // rear wall windows + the classic Chicago wooden back porches
    const R={x:0,z:-21,r:Math.PI};for(let f=0;f<3;f++){bWin(p,R,-9,7.4+f*12,4,6.4,{fr:'#e6e1d6',seed:f+40,mull:false});fBox(p,R,6,5+f*12+4.5,.2,4.4,8.6,.3,'#5a3b2c');}
    const pw='#9aa0a3',pd='#7c8387';
    for(let f=0;f<3;f++){const y=5+f*12;p.box(32,.8,6.4,pd,0,y-.8,-24.4);p.box(32,.5,.5,pw,0,y+3.2,-27.4);for(let i=0;i<9;i++)p.box(.25,3.2,.25,pw,-15.5+i*3.9,y,-27.4);}
    for(const x of[-15.6,15.6])for(const z of[-21.6,-27.4])p.box(.9,41,.9,pw,x,0,z);
    p.box(32.6,.7,7,pd,0,40.6,-24.4);
    for(let f=0;f<3;f++){const y0=f*12-(f?7:0),y1=5+f*12;const L=Math.hypot(y1-Math.max(0,y0),10);
      p.add(new THREE.BoxGeometry(L,.6,3.2),pw,-11.5+(f%2)*8,(y1+Math.max(0,y0))/2,-25.6,0,0,Math.atan2(y1-Math.max(0,y0),10)*(f%2?1:-1));}
    p.g0=g0;},
});
/* ---------- stacked DC rowhouse sections (these are what actually fill the DC map) ---------- */
const DCR_C=['#e9a3a0','#9fc4e0','#ecd89a','#a9d6b5','#cfb0e0','#f0b98f'],DCR_T=['#f7f4ee','#f7f4ee','#4d5b52','#f7f4ee','#f7f4ee','#5b3b2b'],
  DCR_D=['#2b1d16','#5a1e1e','#1f3a2c','#2b1d16','#1d2c45','#2b1d16'];
function dcSec(p,v,kind){const c=DCR_C[v%6],trim=DCR_T[v%6],sl='#4f5862',base='#8a7466',iron='#1d2024',fz=20,g0=p.g0;p.g0=0;
  if(kind==='b')gBox(p,24,10,40,c,0,0,0,0,.14);else p.box(24,10,40,c,0,0,0);
  p.box(24.3,.5,40.3,shade(c,-.14),0,0,0);                                      // floor line where the stack splits
  const B=bBay(p,5,fz,6.4,0,10,c,kind==='b'?.14:0);bRing(p,5,fz,6.8,0,.6,trim);
  const E={x:-6,z:fz,r:0},R={x:0,z:-20,r:Math.PI},S=v*11+(kind==='b'?0:kind==='f'?3:7);
  if(kind==='b'){
    p.box(24.2,2.6,.6,base,0,0,fz+.05);bRing(p,5,fz,6.6,0,2.6,base);
    B.forEach((F,i)=>bWin(p,F,0,3.6,F.w-1.6,5.2,{fr:trim,st:trim,head:'none',seed:S+i,rail:.62}));
    fBox(p,E,0,6,.2,6.4,7.4,.4,trim);fBox(p,E,0,5.6,.42,4.2,6.4,.1,DCR_D[v%6]);fPl(p,E,0,9.1,.43,4.2,.9,BGLASS);
    fBox(p,E,0,9.9,1,7.6,.7,2.2,trim);for(const s of[-1,1])fBox(p,E,s*3.4,9.2,1.4,.6,1,.9,trim);
    bSteps(p,-6,fz,5,3,.85,1.4,shade(base,.1));for(const s of[-1,1])bRail(p,-6+s*2.7,2.55,fz,0,fz+4.2,iron);
    p.box(10.6,.2,5.6,'#6b8f4a',5,0,fz+3.2);p.box(10.6,.35,.35,iron,5.3,2.6,fz+6.1);for(const x of[.2,5.3,10.6])p.box(.4,3,.4,iron,x,0,fz+6.1);
    for(const ox of[-5,5])bWin(p,R,ox,3,4,5,{fr:'#e9e6df',seed:S+ox,mull:false});}
  else{
    B.forEach((F,i)=>bWin(p,F,0,2,F.w-1.6,kind==='t'?5:6,{fr:trim,st:trim,head:'none',seed:S+i,rail:.62}));
    bWin(p,E,0,2,4.4,kind==='t'?4.8:5.8,{fr:trim,st:trim,head:'hood',seed:S+5});
    for(const ox of[-5,5])bWin(p,R,ox,2.4,4,5,{fr:'#e9e6df',seed:S+ox,mull:false});}
  if(kind==='t'){
    p.box(13.2,1.8,2.2,trim,-5.8,8.2,fz+.4);p.box(14,.6,3,shade(trim,-.12),-5.8,10,fz+.6);
    for(const x of[-11.6,-8.4,-5.2,-2])p.box(.9,1.3,1.5,trim,x,7,fz+.6);
    bRing(p,5,fz,7.2,8.6,1.4,trim);bRing(p,5,fz,7.6,10,.5,shade(trim,-.15));
    p.add(new THREE.CylinderGeometry(3.4,7.2,5.4,8,1).rotateY(Math.PI/8),sl,5,13.2,fz);
    p.add(new THREE.ConeGeometry(3.4,3,8).rotateY(Math.PI/8),shade(sl,-.15),5,17.4,fz);p.cyl(.18,.18,2.4,4,iron,5,18.6,fz);
    p.box(24,1,40,'#5a5d61',0,10,0);for(const s of[-1,1])p.box(1,1.8,40,shade(c,-.1),s*11.6,10,0);p.box(24.2,1.6,.6,shade(c,-.08),0,10,-19.7);
    p.box(3.4,6,3,'#9c5a44',-9.6,10,-10);p.box(4,.6,3.6,'#7a7672',-9.6,16,-10);p.box(2.4,1.3,2.6,'#c7cbcf',4,11,-8);}
  p.g0=g0;}
Object.assign(BUILD,{dcb(p,v){dcSec(p,v,'b');},dcf(p,v){dcSec(p,v,'f');},dct(p,v){dcSec(p,v,'t');}});


/* ================= universal city fabric, rebuilt: office tower floors, apartment tower floors, shipping containers ================= */
const OFS=[ // style, wall/spandrel, glass, mullion/frame, band
  {g:1,w:'#3b4752',gl:'#4c6b80',m:'#c4c9ce',b:'#8a9399'},
  {g:0,w:'#d8cebb',gl:'#3a4f5c',m:'#2f353b',b:'#bdb19c'},
  {g:1,w:'#463b33',gl:'#5e5546',m:'#8a7457',b:'#5b4d40'},
  {g:0,w:'#9c5541',gl:'#3a4f5c',m:'#ece7dd',b:'#c9bca6'},
  {g:1,w:'#e1e4e6',gl:'#3f6a6a',m:'#d4d8db',b:'#a9b0b5'},
  {g:0,w:'#b6b7b2',gl:'#34444e',m:'#2a2f34',b:'#96978f'}];
for(const o of OFS)GLASSY.add(o.gl);
const FACES4=h=>[{x:0,z:h,r:0},{x:h,z:0,r:Math.PI/2},{x:0,z:-h,r:Math.PI},{x:-h,z:0,r:-Math.PI/2}];
function hsh(a,b){const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);}
function ofSkin(p,o,v,y0,h,seed,skipFront){FACES4(32).forEach((F,fi)=>{if(skipFront&&fi===0)return;
  if(o.g){fPl(p,F,0,y0+h/2,.06,61,h,o.gl);
    for(let i=0;i<9;i++){const ox=-26.7+i*6.67;const r=hsh(seed+fi,i);
      if(r<.16){const bh=h*(.2+.35*hsh(r,i));fPl(p,F,ox+3.33,y0+h-bh/2,.09,6.2,bh,'#c9ccc8');}}
    for(let i=0;i<=9;i++)fBox(p,F,-30+i*6.67,y0+h/2,.35,.6,h,.7,o.m);
    fPl(p,F,0,y0+.25,.12,61,.5,o.m);}
  else{for(let i=0;i<6;i++)bWin(p,F,-25+i*10,y0+1.2,5.4,h-2.8,{fr:o.m,st:o.b,head:'none',seed:seed*7+fi*11+i,rail:.7});}});
  for(const[x,z]of[[-32,-32],[32,-32],[-32,32],[32,32]])p.box(2.2,h+1,2.2,o.g?o.m:shade(o.w,-.08),x,y0-.5,z);}
function ofFloor(p,v,kind){const o=OFS[v%6],g0=p.g0;p.g0=0;
  p.box(66,1.6,66,o.b);                                               // floor slab edge: the line where the stack splits
  if(kind==='b'){
    gBox(p,64,12.4,64,o.g?o.w:o.w,0,1.6,0,0,.08);p.box(66.4,2,66.4,'#3a3a3d',0,1.6);
    FACES4(32).forEach((F,fi)=>{fPl(p,F,0,7.8,.06,58,8.6,BGLASS2);for(let i=0;i<=6;i++)fBox(p,F,-29+i*9.67,7.8,.35,.8,8.6,.7,'#24282c');
      fBox(p,F,0,12.6,.3,64,1.2,.6,o.m);});
    const E={x:0,z:32,r:0};fBox(p,E,0,12,4,26,.9,8,o.m);fBox(p,E,0,12.9,7.9,26,1.2,.3,'#20262b');
    p.add(new THREE.CylinderGeometry(3.6,3.6,8,10),'#5d7787',0,7.6,32.2);p.cyl(3.9,3.9,.6,10,'#2a2f34',0,11.6,32.2);
    for(const s of[-1,1]){p.box(5,2.4,5,'#4a4a4c',s*18,0,36);p.ball(2.6,'#56864a',s*18,3.4,36,1,1,.8,1);}
  }else{p.box(64,12.4,64,o.w,0,1.6);ofSkin(p,o,v,kind==='t'?2.6:2.4,kind==='t'?9.4:10.2,v*13+(kind==='t'?5:1));}
  if(kind==='t'){p.box(66,2.4,66,o.b,0,12.4);p.box(63,.5,63,'#4d4f52',0,13.2);
    p.box(22,7,18,shade(o.w,-.05),-12,13.6,-10);for(let i=0;i<4;i++)p.plane(16,.6,'#6a7076',-12,15.2+i*1.3,-.95);
    p.box(10,6,10,'#a9b0b6',14,13.6,10);p.cyl(3.6,3.6,.8,10,'#3a4045',14,19.6,10);
    for(const x of[6,12])p.box(4,2.4,3,'#c7cbcf',x,13.6,-18);p.cyl(.35,.2,22,5,'#9aa0a6',22,13.6,-20);}
  p.g0=g0;}

const APS=[ // wall, frame, rail, accent, brick?
  {w:'#a4553f',f:'#efeae2',r:'#2b2f33',a:'#a4553f'},
  {w:'#cdb08a',f:'#3b3f44',r:'#3b3f44',a:'#8f6f4b'},
  {w:'#e8e4dc',f:'#5b6168',r:'#5b6168',a:'#d9774a'},
  {w:'#a9adb0',f:'#f2f2f0',r:'#2b2f33',a:'#5f8fb0'},
  {w:'#c8775a',f:'#f1ece4',r:'#3a3530',a:'#efe6d6'}];
const BAL_GL='#9fb9c6';GLASSY.add(BAL_GL);
function apBalcony(p,F,ox,y,s){fBox(p,F,ox,y+.4,2.3,14,.8,4.6,'#c9c6bf');            // slab
  fBox(p,F,ox,y+4,0,10.8,8.4,.3,s.f);fPl(p,F,ox,y+4,.2,10,7.6,BGLASS);fPl(p,F,ox,y+4,.22,.3,7.6,s.f);if(hsh(ox,y)<.5)fPl(p,F,ox-2.5,y+4,.21,4.6,7.6,'#d8cdb5');   // sliding door
  fPl(p,F,ox,y+2.4,4.58,13.6,3,BAL_GL);fBox(p,F,ox,y+4,4.6,14,.35,.35,s.r);             // glass railing + handrail
  for(const e of[-1,1]){fBox(p,F,ox+e*6.85,y+2.4,2.3,.25,3.2,4.4,s.r);}}
function apFloor(p,v,kind){const s=APS[v%5],g0=p.g0,seed=v*17+(kind==='b'?0:kind==='f'?3:9);p.g0=0;
  p.box(50,1.4,50,shade(s.w,-.18),0,0,0);
  if(kind==='b')gBox(p,46,10.6,46,s.w,0,1.4,0,0,.1);else p.box(46,10.6,46,s.w,0,1.4);
  const F=FACES4(23);
  if(kind==='b'){const E=F[0];fPl(p,E,0,6.2,.06,18,8.4,BGLASS2);fBox(p,E,0,6.2,0,19,9.2,.3,'#24282c');fPl(p,E,0,6,.1,.3,8.4,'#24282c');
      fBox(p,E,0,10.4,3.4,20,.8,7,s.a);fPl(p,E,0,12.2,.05,9,1.4,'#f2efe8');
      for(const e of[-1,1]){bWin(p,E,e*16.5,3.4,6,5.8,{fr:s.f,st:shade(s.w,-.15),head:'none',seed:seed+e});p.box(5,2,3.5,'#5a5a5c',e*16.5,0,26);p.ball(2,'#5b8a4c',e*16.5,2.8,26,1,1.1,.7,.9);}
      for(const fi of[1,2,3])for(const ox of[-12,0,12])bWin(p,F[fi],ox,3.4,6,5.8,{fr:s.f,st:shade(s.w,-.15),head:'none',seed:seed+fi*5+ox});}
  else{const y=1.4;
    for(const fi of[0,2]){const Fc=F[fi];apBalcony(p,Fc,-12,y,s);apBalcony(p,Fc,12,y,s);
      if(v%5===2||v%5===3)fPl(p,Fc,0,y+5.3,.05,6.6,10.6,s.a);bWin(p,Fc,0,y+2.6,3.4,5.4,{fr:s.f,seed:seed+fi,mull:false});}
    for(const fi of[1,3])[-14,0,14].forEach((ox,i)=>{bWin(p,F[fi],ox,y+2.4,6,6,{fr:s.f,st:shade(s.w,-.15),head:'flat',seed:seed+fi*7+i});
      if(hsh(seed+fi,i)<.35)fBox(p,F[fi],ox,y+.9,1.4,3.2,2,2.4,'#d5d8da');});}
  if(kind==='t'){for(const[w,d,x,z]of[[50,1,0,24.5],[50,1,0,-24.5],[1,48,24.5,0],[1,48,-24.5,0]])p.box(w,2,d,shade(s.w,-.18),x,12,z);
    p.box(46,.4,46,'#55585b',0,12);p.box(11,7,10,s.w,10,12.4,-10);p.box(11.6,.6,10.6,shade(s.w,-.2),10,19.4,-10);
    for(const x of[-14,-8])p.box(4,2.6,3.4,'#cfd3d6',x,12.4,-14);
    p.box(14,.4,12,'#9b7a5a',-10,12.4,9);for(const[x,z]of[[-15,5],[-5,13]]){p.box(3.4,2,3.4,'#6b6e70',x,12.4,z);p.ball(2.2,'#5f9152',x,15,z,1);}
    p.cyl(.2,.2,6,4,'#d9d9d9',-9,12.8,9);p.add(new THREE.ConeGeometry(4.2,1.8,8),s.a,-9,19.2,9);}
  p.g0=g0;}

/* corrugated steel sheet in the XY plane, facing +z, with rust streaks baked into vertex colours */
function corr(len,h,period,dep,c,seed){const pos=[],col=[],cc=new THREE.Color(c),P=period,prof=[[0,0],[.12,dep],[.5,dep],[.62,0],[1,0]];
  const n=Math.round(len/P),xs=[];for(let i=0;i<n;i++)for(let k=(i?1:0);k<prof.length;k++)xs.push([-len/2+(i+prof[k][0])*P,prof[k][1],i]);
  for(let j=0;j<xs.length-1;j++){const[a,za,ia]=xs[j],[b,zb]=xs[j+1],r=hsh(seed,ia),f=.86+.16*r,lo=f*.82;
    const q=[[a,0,za,lo],[b,0,zb,lo],[b,h,zb,f],[a,0,za,lo],[b,h,zb,f],[a,h,za,f]];
    for(const[x,y,z,ff]of q){pos.push(x,y,z);col.push(cc.r*ff,cc.g*ff,cc.b*ff);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('aGloss',new THREE.BufferAttribute(new Float32Array(pos.length/3),1));g.computeVertexNormals();return g;}
const CTNS=['#b03a2e','#2a6496','#c98b2b','#2e7d4f','#6c4a8a','#5e6b75'];
function ctnBuild(p,v){const c=CTNS[v%6],dk=shade(c,-.32),fr=shade(c,-.18),g0=p.g0;p.g0=.15;
  p.box(78,24,28,dk,0,1,0);                                                     // inner shell
  p.add(corr(76,23.6,3.2,.7,c,v*3+1),null,0,1.2,14);
  p.add(corr(76,23.6,3.2,.7,c,v*3+2),null,0,1.2,-14,0,Math.PI,0);
  p.add(corr(26,23.6,3,.6,c,v*3+3),null,-39,1.2,0,0,-Math.PI/2,0);
  p.box(77.6,.9,28.6,shade(c,.06),0,25.1,0);                                    // roof
  for(const s of[-1,1]){p.box(80,1.3,1.2,fr,0,0,s*14.6);p.box(80,1.1,1.2,fr,0,24.9,s*14.6);p.box(1.2,1.1,30,fr,s*39.6,24.9,0);p.box(1.2,1.3,30,fr,s*39.6,0,0);}
  for(const x of[-39.4,39.4])for(const z of[-14.4,14.4]){p.box(1.6,26,1.6,fr,x,0,z);for(const y of[0,24.4])p.box(2,1.6,2,'#3a3d40',x,y,z);}
  // cargo doors
  for(const s of[-1,1]){p.box(.6,23.4,13.6,c,39.5,1.3,s*7);for(const z of[3,9])p.box(.5,22.4,1.1,shade(c,.08),39.9,1.8,s*z-s*.2);
    for(const z of[2.4,10.6]){p.cyl(.28,.28,23,5,'#7c8288',40.3,1.3,s*z);p.box(.5,.9,2.4,'#7c8288',40.4,11,s*(z-1.1));}}
  p.plane(.3,23.4,'#1b1d1f',40.06,13,0,Math.PI/2);
  p.plane(5,1.2,'#f1f1f1',40.1,21.6,-9,Math.PI/2);p.plane(3.4,1,'#f1f1f1',40.1,19.9,-9.8,Math.PI/2);
  // side marking: company block + ID characters
  p.plane(22,6,'#efeeea',-12,16,14.8);p.plane(20,4,c,-12,16,14.82);
  for(let i=0;i<7;i++)p.plane(.9,1.4,'#f1f1f1',24+i*1.4,21.4,14.8);
  p.g0=g0;}

Object.assign(BUILD,{
  flrbase(p,v){ofFloor(p,v,'b');},flr(p,v){ofFloor(p,v,'f');},flrtop(p,v){ofFloor(p,v,'t');},
  aptb(p,v){apFloor(p,v,'b');},apt(p,v){apFloor(p,v,'f');},aptt(p,v){apFloor(p,v,'t');},
  ctn(p,v){ctnBuild(p,v);},
});


/* ================= stacked row buildings, rebuilt: NY brownstones, London terraces, Tokyo pencil towers, Town row houses ================= */
/* light window for heavily repeated floors: frame, glass, sash bar, optional sill and blinds */
function lWin(p,F,ox,y,w,h,fr,st,seed,bar=.55){fBox(p,F,ox,y+h/2,.1,w+.8,h+.8,.4,fr);fPl(p,F,ox,y+h/2,.32,w,h,BGLASS);
  const r=hsh(seed,ox+y);if(r<.3)fPl(p,F,ox,y+h*.8,.34,w,h*.4,['#efe4cc','#e2d8c4','#d6cbb4'][(r*10|0)%3]);
  if(bar)fPl(p,F,ox,y+h*bar,.35,w,.3,fr);if(st)fBox(p,F,ox,y-.3,.55,w+1.4,.6,1.2,st);}
/* the back of a row house is rarely seen: cheap flat windows */
function bkWins(p,d,xs,y,w,h,fr){const F={x:0,z:-d/2,r:Math.PI};for(const x of xs){fPl(p,F,x,y+h/2,.04,w+.8,h+.8,fr);fPl(p,F,x,y+h/2,.06,w,h,BGLASS);}}
function rowShell(p,w,h,d,wall,line,base){if(base)gBox(p,w-.4,h-1,d-.4,wall,0,1,0,0,.12);else p.box(w-.4,h-1,d-.4,wall,0,1);p.box(w,1,d,line);}

/* ---- New York brownstone: sandstone face, high stoop with balustrade, pedimented windows, bracketed cornice ---- */
const BSN=['#6b4535','#7a5442','#5f4a3e'];
function bsFloor(p,v,k){const c=BSN[v%3],dk=shade(c,-.22),lt=shade(c,.12),fz=20,F={x:0,z:fz,r:0},S=v*13+(k==='b'?1:k==='f'?2:3);
  rowShell(p,26,11,40,c,dk,k==='b');
  if(k==='b'){
    for(let i=0;i<3;i++)fPl(p,F,0,1.2+i*1.1,.02,25.6,.18,dk);                    // rusticated garden level
    fPl(p,F,4,2,.04,8,2.2,'#2a3036');for(const x of[1,3,5,7])fBox(p,F,x,2,.25,.2,2.4,.2,'#1d2024');
    // stoop
    for(let i=0;i<5;i++)p.box(5.4,.9*(5-i),1.5,lt,-7,0,fz+i*1.5+.75);
    for(const s of[-1,1]){p.add(new THREE.BoxGeometry(1,3.4,8.2),c,-7+s*3.2,3.2,fz+3.6,.55,0,0);p.box(1.3,6.4,1.3,dk,-7+s*3.2,0,fz+7.4);}
    fBox(p,{x:-7,z:fz,r:0},0,7.6,.2,5.6,7.4,.5,dk);fPl(p,{x:-7,z:fz,r:0},0,7.2,.46,4,6.2,'#3a2418');fPl(p,{x:-7,z:fz,r:0},0,10,.47,4,.9,BGLASS);
    fBox(p,{x:-7,z:fz,r:0},0,10.8,1,6.6,.9,2.2,dk);
    for(const x of[0,7])lWin(p,F,x,5,4.2,5.2,'#2e2a26',dk,S+x);
    for(const x of[0,7]){fBox(p,F,x,10.6,.6,6,.9,1.2,dk);}
    p.box(14,.25,.25,'#1d2024',4,3.2,fz+6.6);for(const x of[-2.6,4,10.6])p.box(.3,3.4,.3,'#1d2024',x,0,fz+6.6);
    bkWins(p,40,[-6,6],3,4,5,'#e6e1d6');}
  else{const top=k==='t',h=top?5.4:6.4;
    for(const x of[-7,0,7]){lWin(p,F,x,2.2,4.4,h,'#2e2a26',dk,S+x);fBox(p,F,x,2.2+h+.9,.6,6.2,1,1.2,dk);fBox(p,F,x,2.2+h+1.55,.65,6.8,.35,1.4,lt);}
    bkWins(p,40,[-6,6],3,4,5,'#e6e1d6');}
  if(k==='t'){p.box(27,1.8,2.6,dk,0,8.9,fz+.5);p.box(27.6,.5,3.2,shade(dk,-.15),0,10.7,fz+.6);
    for(const x of[-12,-7,-2,3,8,12])p.box(.8,1.3,1.6,dk,x,7.6,fz+.8);
    p.box(26,.6,40,'#4b4b4d',0,10.6,0);p.box(26,1.4,.6,dk,0,10.6,-19.7);p.box(3,4.5,3,'#8a5440',-10,10.6,-8);p.box(3.5,.5,3.5,'#7a7672',-10,15.1,-8);}}

/* ---- London terrace: stucco, columned porch, iron area railings, balconettes, slate mansard with chimney pots ---- */
const TEN=[{w:'#efece4',u:'#efece4',d:'#1f2d4f'},{w:'#ece6da',u:'#b9a07a',d:'#7a1e22'},{w:'#e9e2cf',u:'#e9e2cf',d:'#22422f'}];
function teFloor(p,v,k){const s=TEN[v%3],fz=21,F={x:0,z:fz,r:0},iron='#1b1d20',S=v*7+(k==='b'?1:k==='f'?2:3);
  rowShell(p,26,11,42,k==='b'?s.w:s.u,shade(s.w,-.1),k==='b');
  if(k==='b'){
    for(let i=0;i<5;i++)fPl(p,F,0,1.6+i*1.9,.02,25.6,.15,shade(s.w,-.16));       // rusticated stucco
    fBox(p,{x:-7,z:fz,r:0},0,5.2,.2,4.6,8.2,.4,'#e6e2d8');fPl(p,{x:-7,z:fz,r:0},0,5,.42,3.6,7.4,s.d);fPl(p,{x:-7,z:fz,r:0},0,8.2,.43,3.6,1,BGLASS);
    for(const e of[-1,1])p.cyl(.55,.6,8.6,8,'#f4f2ec',-7+e*2.9,1.2,fz+3.3);       // porch columns
    p.box(7.8,1.2,4.6,'#f4f2ec',-7,9.8,fz+2.2);p.box(8.2,.4,5,shade(s.w,-.1),-7,11,fz+2.3);
    p.box(7,.6,4.4,'#d9d5cc',-7,0,fz+2.3);p.box(7.6,.6,5.6,'#cfcac0',-7,.6,fz+2.6);
    for(const x of[0,7]){lWin(p,F,x,2.6,4,7.2,'#f7f6f2','#e6e2d8',S+x);fBox(p,F,x,10.3,.5,5.4,.7,1,'#f4f2ec');}
    p.box(17,.3,.3,iron,4.5,3.4,fz+4.8);p.box(17,.3,.3,iron,4.5,.6,fz+4.8);         // area railings (+ dark light-well behind)
    for(let i=0;i<8;i++)p.box(.22,3.6,.22,iron,-3.6+i*2.3,0,fz+4.8);p.add(new THREE.PlaneGeometry(16,3.8).rotateX(-Math.PI/2),'#2b2f33',4.5,.06,fz+2.6);
    bkWins(p,42,[-6,6],3,4,6,'#ece8df');}
  else{const top=k==='t',h=top?5.6:7.2;
    for(const x of[-7,0,7]){lWin(p,F,x,2.2,4,h,'#f7f6f2',s.u===s.w?'#e3dfd5':'#efece4',S+x);
      if(s.u===s.w)fBox(p,F,x,2.2+h+.9,.55,5.6,.8,1.1,'#f4f2ec');else fBox(p,F,x,2.2+h+.6,.25,5,.9,.5,'#efece4');
      if(!top){fBox(p,F,x,4,1.4,5.2,.25,.25,iron);for(const e of[-2.4,0,2.4])fBox(p,F,x+e,2.6,1.4,.2,2.8,.2,iron);}}
    p.box(26.2,.6,.8,'#f4f2ec',0,10.3,fz+.3);bkWins(p,42,[-6,6],3,4,6,'#ece8df');}
  if(k==='t'){p.box(26,1.6,.8,'#f4f2ec',0,10.6,fz-.4);hip(p,26,40,6,'#575d64',10.6,.55,0,-1);
    for(const x of[-6,6]){p.box(3.4,3.4,2.4,'#575d64',x,10.8,fz-4);fPl(p,{x,z:fz-2.8,r:0},0,12.8,.0,2,2.2,BGLASS);}
    for(const e of[-1,1]){p.box(2.2,8,7,s.u===s.w?'#e8e4da':'#b59a72',e*12.4,10.6,-2);for(const z of[-4,-2,0])p.cyl(.45,.55,1.8,6,'#b5573c',e*12.4,18.6,z);}}}

/* ---- Tokyo pencil building: tiled facade, window band, AC units, vertical signboard, shopfront, rooftop tank ---- */
const PCN=[['#dcd8d0','#c9302c'],['#b7bcc1','#2a6fb5'],['#e4dac8','#d9a521'],['#9fa8ae','#2f8a52']];
function pcFloor(p,v,k){const[c,sg]=PCN[v%4],fz=14,F={x:0,z:fz,r:0},S=v*5+(k==='b'?1:k==='f'?2:3);
  rowShell(p,22,10,28,c,shade(c,-.25),k==='b');
  if(k==='b'){fBox(p,F,0,4.4,.15,18,7.4,.3,'#2b2f33');fPl(p,F,-2,4.4,.32,11,6.6,BGLASS2);fPl(p,F,6.2,4,.32,4,6,'#9aa0a5');
      for(let i=0;i<6;i++)fPl(p,F,6.2,1.4+i*1,.34,4,.12,'#7c8288');                   // roll shutter
      fBox(p,F,0,8.8,.7,21,1.6,.8,sg);for(let i=0;i<4;i++)fPl(p,F,-6+i*3.2,8.8,1.12,2.2,.8,'#ffffff');
      p.add(new THREE.BoxGeometry(14,.4,3.4),shade(sg,-.1),-2,7.9,fz+1.8,.35,0,0);
      p.box(1.6,1.4,1,'#d23a3a',-9.6,0,fz+1.4);p.box(1.6,1.4,1,'#3a7bd2',-7.8,0,fz+1.4);}
  else{fBox(p,F,0,5.2,.12,17,6.2,.35,'#c9cdd1');fPl(p,F,0,5.2,.31,16.2,5.6,BGLASS);
    for(const x of[-2.7,2.7])fPl(p,F,x,5.2,.33,.3,5.6,'#c9cdd1');
    if(hsh(S,1)<.6)fPl(p,F,-5.4,6.2,.34,5,3.4,'#e8e1cf');
    p.box(18,.4,1.6,shade(c,-.15),0,1.6,fz+.8);p.box(3.4,2.4,1.4,'#e3e5e6',-6.5,2,fz+.9);fPl(p,F,-6.5,3.2,1.62,1.9,1.9,'#55595c');
    for(let i=0;i<4;i++)p.box(.12,1.2,.12,'#d0d3d5',-8.6+i*1.4,2,fz+1.55);}
  if(k!=='t'){p.box(2,10,4.6,sg,9.2,0,fz+2.3);p.plane(4,8.4,'#f5f3ee',10.21,5,fz+2.3,Math.PI/2);
    for(let i=0;i<3;i++)p.plane(2.4,1.8,shade(sg,-.15),10.22,7.4-i*2.5,fz+2.3,Math.PI/2);}
  fPl(p,{x:0,z:-fz,r:Math.PI},0,5.2,.04,14,4.6,BGLASS);p.cyl(.35,.35,10,5,'#9aa0a5',-9.8,0,-fz-.4);
  if(k==='t'){for(const[w,d,x,z]of[[22,.3,0,13.8],[22,.3,0,-13.8],[.3,28,10.8,0],[.3,28,-10.8,0]])p.box(w,.3,d,'#c9cdd1',x,12.6,z);
    for(const[x,z]of[[10.8,13.8],[-10.8,13.8],[10.8,-13.8],[-10.8,-13.8]])p.box(.3,2.8,.3,'#c9cdd1',x,10,z);
    p.box(22,.4,28,'#6a6d70',0,10,0);p.cyl(3.4,3.4,5,12,'#cfd4d8',-4,13,-6);for(const[x,z]of[[-6,-8],[-2,-8],[-6,-4],[-2,-4]])p.box(.4,3,.4,'#8a9095',x,10,z);
    for(const x of[4,8])p.box(3,2.2,2.6,'#e3e5e6',x,10.4,-9);
    p.box(16,6,.6,sg,0,12,8);p.plane(14,4.4,'#f5f3ee',0,15,8.32);for(let i=0;i<4;i++)p.plane(2.4,2,sg,-4.8+i*3.2,15,8.34);
    for(const x of[-6,6])p.box(.4,3,.4,'#8a9095',x,10,8);}}

/* ---- Town row house: painted brick, shutters, little porch hood, gable roof with dormer and chimney ---- */
const RHN=['#b5574b','#5f7f99','#d1aa62','#6f8f6a','#86688c','#c98a55','#e8e3d8','#4f8a83'];
function rhFloor(p,v,k){const c=RHN[v%8],tr=v%8===6?'#4d5b63':'#f2efe8',sh=shade(c,-.38),fz=21,F={x:0,z:fz,r:0},S=v*3+(k==='b'?1:k==='f'?2:3);
  rowShell(p,26,11,42,c,shade(c,-.2),k==='b');
  const win=x=>{lWin(p,F,x,2.6,4,6,tr,'#d9d4c8',S+x);for(const e of[-1,1])fBox(p,F,x+e*3.1,5.6,.3,1.8,6.6,.25,sh);};
  if(k==='b'){fBox(p,{x:-6,z:fz,r:0},0,4.8,.15,5.4,8.4,.3,tr);fPl(p,{x:-6,z:fz,r:0},0,4.6,.32,4,7.6,['#7a1e22','#1f2d4f','#2a2a2a','#22422f'][v%4]);
      fPl(p,{x:-6,z:fz,r:0},0,7.6,.33,2.4,1.2,BGLASS);p.cyl(.18,.18,.4,6,'#c9a54a',-4.7,4.6,fz+.5);
      p.add(prismGeo(7.4,2,3.2),tr,-6,9.6,fz+1.6);p.box(7.4,.4,3.2,tr,-6,9.2,fz+1.6);
      for(const e of[-1,1])p.box(.3,.3,2.6,sh,-6+e*3.4,8.6,fz+1.6);
      p.box(6,1,2.4,'#b8b2a6',-6,0,fz+1.2);p.box(6,.5,4.2,'#c4beb2',-6,0,fz+2.1);
      win(6);p.box(5,1.4,1.4,'#7a4a2e',6,1.2,fz+.9);p.ball(1.3,'#5b8a4c',4.6,2.9,fz+.9,1);p.ball(1.3,'#c95a7a',7.4,2.9,fz+.9,1);}
  else{win(-6);win(6);}
  bkWins(p,42,[-6,6],3,4,5,'#ece8df');
  if(k==='t'){p.box(26.6,.6,42.6,tr,0,10.6);p.add(prismGeo(27.2,9,43.4),['#4a4440','#3f4a50','#5b3a2e','#55524d'][v%4],0,11);
    fBox(p,{x:0,z:fz+.9,r:0},0,14,.0,3.4,3.4,.3,tr);fPl(p,{x:0,z:fz+.9,r:0},0,14,.17,2.6,2.6,BGLASS);fBox(p,{x:0,z:fz+.9,r:0},0,15.9,.3,4,.4,.8,tr);
    p.box(3,6,3,shade(c,-.1),8,15,-8);p.box(3.6,.5,3.6,'#7a7672',8,21,-8);}}

Object.assign(BUILD,{
  bsb(p,v){bsFloor(p,v,'b');},bsf(p,v){bsFloor(p,v,'f');},bst(p,v){bsFloor(p,v,'t');},
  teb(p,v){teFloor(p,v,'b');},tef(p,v){teFloor(p,v,'f');},tet(p,v){teFloor(p,v,'t');},
  pcb(p,v){pcFloor(p,v,'b');},pcf(p,v){pcFloor(p,v,'f');},pct(p,v){pcFloor(p,v,'t');},
  rhb(p,v){rhFloor(p,v,'b');},rhf(p,v){rhFloor(p,v,'f');},rht(p,v){rhFloor(p,v,'t');},
});


/* ================= towers, rebuilt: Art Deco setback, modernist slab, glass curtain-wall, NY tenement ================= */
/* ---- Art Deco setback tower: continuous stone piers, recessed window columns, dark metal spandrels ---- */
const STPN=[{w:'#d6ccb6',sp:'#4a4038'},{w:'#c4a27e',sp:'#3e3a36'},{w:'#b9bcbd',sp:'#38423f'},{w:'#e3d2bd',sp:'#5a4632'}];
function stpFloor(p,v,tier){const o=STPN[v%4],S=[84,66,48][tier],n=[8,6,4][tier],h=S-2,step=(S-6)/n,seed=v*19+tier*7;
  p.box(S,1.6,S,shade(o.w,-.12));p.box(h,12.4,h,o.w,0,1.6);
  FACES4(h/2).forEach((F,fi)=>{fPl(p,F,0,2.9,.05,S-6,2.4,o.sp);fPl(p,F,0,8.1,.05,S-6,7.6,BGLASS);
    for(let i=0;i<n;i++){const r=hsh(seed+fi,i);if(r<0){const bh=7.6*(.25+.4*hsh(r,fi));fPl(p,F,-S/2+3+step*(i+.5),11.9-bh/2,.07,step-2,bh,'#d8d4c8');}}
    for(let i=1;i<n;i++)fBox(p,F,-S/2+3+step*i,7,.7,1.8,14,1.4,o.w);
    fPl(p,F,0,12.4,.06,S-6,.3,shade(o.w,-.1));});
  for(const[x,z]of[[-1,-1],[1,-1],[-1,1],[1,1]])p.box(3.6,14,3.6,shade(o.w,.04),x*(h/2-.6),0,z*(h/2-.6));}

/* ---- modernist slab: balcony grid with coloured panels, fins, pilotis lobby, rooftop machine rooms ---- */
const SLN=[{w:'#dcd9d2',pn:'#c9643c'},{w:'#cfccc4',pn:'#4f7fa8'},{w:'#e2ddd1',pn:'#d9b14a'},{w:'#c8c9c6',pn:'#e4e1da'}];
function slFloor(p,v,k){const o=SLN[v%4],seed=v*23+(k==='b'?1:k==='f'?2:3),F=[{x:0,z:22,r:0},{x:0,z:-22,r:Math.PI}];
  p.box(110,1.6,46,shade(o.w,-.15));
  if(k==='b'){p.box(98,12.4,36,'#3a4048',0,1.6);
    for(const Fc of F){fPl(p,{x:0,z:Fc.z*18/22,r:Fc.r},0,7.8,.05,96,11.4,BGLASS2);for(let i=0;i<=8;i++)fBox(p,{x:0,z:Fc.z*18/22,r:Fc.r},-48+i*12,7.8,.25,.5,12.4,.5,'#2a2f34');}
    for(const z of[-19,19])for(let i=0;i<7;i++)p.cyl(1.5,1.5,12.4,8,o.w,-48+i*16,1.6,z);
    p.box(110,1.8,46,o.w,0,12.2);p.box(26,1,8,'#2f353b',0,10.6,23);p.box(26,.4,8.4,shade(o.pn,-.1),0,11.6,23);
    for(const x of[-30,30]){p.box(6,2.6,4,'#7a7e82',x,0,24);p.ball(2.6,'#56864a',x,3.6,24,1,1,.8,1);}}
  else{p.box(108,12.4,44,o.w,0,1.6);
    for(const Fc of F){fPl(p,Fc,0,8,.05,104,8.6,BGLASS);
      for(let i=0;i<12;i++){const x=-49.5+i*9,r=hsh(seed+Fc.r,i);
        fBox(p,Fc,x,3.4,.9,8.4,3.6,1.8,(i%3===1)?o.pn:shade(o.w,.05));}
      for(let i=0;i<=6;i++)fBox(p,Fc,-54+i*18,7.8,.9,.7,12.4,1.9,shade(o.w,-.04));}
    for(const s of[-1,1]){const E={x:s*54,z:0,r:s*Math.PI/2};fPl(p,E,0,7.8,.05,3.4,9,BGLASS);fPl(p,E,10,7.8,.05,1.6,9,BGLASS);fPl(p,E,-10,7.8,.05,1.6,9,BGLASS);}}
  if(k==='t'){p.box(110,1.8,46,shade(o.w,-.15),0,14);p.box(106,.4,42,'#55585b',0,14.2);
    for(const x of[-34,34])p.box(16,8,14,o.w,x,14,0);p.box(4,1.6,4,'#c7cbcf',-10,14.2,-10);p.cyl(.3,.15,16,5,'#9aa0a6',34,22,4);}}

/* ---- glass curtain-wall tower: reflective unitised glass, fine mullions, double-height lobby, crown or spire ---- */
const GLN=[{g:'#4a6e8c',m:'#a9b4bd'},{g:'#467476',m:'#b8c2c4'},{g:'#7f8f9c',m:'#d0d6da'},{g:'#2c4053',m:'#8e9aa5'}];
for(const o of GLN)GLASSY.add(o.g);
function glFloor(p,v,k){const o=GLN[v%4],seed=v*29+(k==='b'?1:k==='f'?2:3);
  p.box(80,1.2,80,shade(o.g,-.25));
  if(k==='b'){p.box(68,14.8,68,'#d9d3c6',0,1.2);
    FACES4(38).forEach((F,fi)=>{fPl(p,F,0,8.6,.05,72,14.8,'#9fb6c2');for(let i=0;i<=8;i++)fPl(p,F,-36+i*9,8.6,.08,.5,14.8,'#2a2f34');fPl(p,F,0,13.4,.09,72,.5,'#2a2f34');});
    for(const x of[-38,38])for(const z of[-38,38])p.box(3,14.8,3,o.m,x,1.2,z);
    p.box(36,1.4,12,o.m,0,13.6,45);p.cyl(4,4,10,12,'#7b96a6',0,1.2,40);p.cyl(4.3,4.3,.8,12,'#2a2f34',0,11.2,40);
    for(const x of[-26,26]){p.box(8,2.4,4,'#4a4a4c',x,0,44);p.ball(3,'#56864a',x,3.2,44,1,1.2,.8,1);}
    p.box(80,1.6,80,shade(o.g,-.25),0,16);}
  else{p.box(78,14.8,78,shade(o.g,-.35),0,1.2);
    FACES4(39).forEach((F,fi)=>{fPl(p,F,0,8.8,.05,78,14,o.g);fPl(p,F,0,1.9,.06,78,1.4,shade(o.g,-.3));
      for(let i=0;i<16;i++){const r=hsh(seed+fi,i);}
      for(let i=1;i<16;i++)fPl(p,F,-39+i*4.875,8.6,.09,.28,14.8,o.m);});
    for(const x of[-39,39])for(const z of[-39,39])p.box(1.6,16,1.6,o.m,x,0,z);}
  if(k==='t'){p.box(80,1.4,80,o.m,0,15.6);
    const c=shade(o.g,-.2);p.box(66,9,66,c,0,17);
    FACES4(33).forEach(F=>{for(let i=0;i<6;i++)fPl(p,F,0,18+i*1.4,.06,66,.45,o.m);});
    if(v%2){p.cyl(2.6,.4,44,8,'#d7dce0',0,26);p.cyl(4,4,1,8,o.m,0,26);}
    else{p.cyl(18,18,.6,20,'#5a5e62',0,26);p.add(new THREE.PlaneGeometry(3,14).rotateX(-Math.PI/2),'#f2f2f0',-4,26.7,0);p.add(new THREE.PlaneGeometry(3,14).rotateX(-Math.PI/2),'#f2f2f0',4,26.7,0);p.add(new THREE.PlaneGeometry(8,2.6).rotateX(-Math.PI/2),'#f2f2f0',0,26.7,0);}}}

/* ---- NY tenement: brick, stone lintels, zig-zag iron fire escape, storefronts, bracketed cornice, rooftop water tank ---- */
const TNN=[{c:'#8e3b2e',k:'#2f2a26'},{c:'#9a5a3e',k:'#3b4a3f'},{c:'#6e4636',k:'#4a3a30'}];
function tnFloor(p,v,k){const o=TNN[v%3],c=o.c,st='#d8d0bf',iron='#1c1e21',fz=24,F={x:0,z:fz,r:0},S=v*31+(k==='b'?1:k==='f'?2:3);
  rowShell(p,44,11,48,c,shade(c,-.25),k==='b');
  const X=[-16,-10,-3.5,3.5,10,16];
  if(k==='b'){for(const sx of[-1,1]){const x=sx*12.5;fBox(p,F,x,4.6,.15,15,7.8,.3,o.k);fPl(p,F,x,4.2,.32,14,6.4,BGLASS2);fPl(p,F,x,8.1,.33,14,.3,o.k);
        fBox(p,F,x,9.4,.4,15.4,1.6,.6,o.k);for(let i=0;i<5;i++)fPl(p,F,x-5.6+i*2.8,9.4,.72,1.8,.8,'#e9e3d3');
        p.add(new THREE.BoxGeometry(15,.3,4),['#2e6b3a','#8c2a2a','#22446e'][(v+sx+3)%3],x,7.9,fz+2.1,.4,0,0);}
      fBox(p,F,0,5,.2,6,9.6,.5,st);fPl(p,F,0,4.4,.46,4,7.6,'#3a2a20');fPl(p,F,0,8.8,.47,4,1.2,BGLASS);
      p.box(6,.8,2.2,st,0,0,fz+1.1);p.box(6,.6,1.2,st,0,.8,fz+.6);
      for(const x of[-8,8])p.box(.6,11,.6,o.k,x,0,fz+.35);}
  else{const top=k==='t',h=top?5.4:6;
    for(const x of X){lWin(p,F,x,2.4,3.4,h,'#ece7dc',st,S+x);fBox(p,F,x,2.4+h+.85,.4,4.6,.9,.7,st);}
    // fire escape across the middle bays
    p.box(15,.35,4.2,iron,-6.75,1.6,fz+2.1);p.box(15,.25,.25,iron,-6.75,4.8,fz+4.1);
    for(const x of[-14,-9,-4.5,0.5])p.box(.2,3.2,.2,iron,x,1.8,fz+4.1);for(const x of[-14,.5])p.box(.25,.25,4.2,iron,x,4.8,fz+2.1);
    for(const x of[-11,-7,-3])p.box(.12,3,.12,iron,x,1.9,fz+4.1);
    if(!top)p.add(new THREE.BoxGeometry(14.5,.3,1.5),iron,-6.5,7.2,fz+3.2,0,0,Math.atan2(11,13));}
  bkWins(p,48,[-12,0,12],3,3.6,5,'#e6e1d6');
  if(k==='t'){p.box(45,2.2,3,o.k,0,8.6,fz+.8);p.box(45.6,.5,3.6,shade(o.k,-.1),0,10.8,fz+1);
    for(let i=0;i<9;i++)p.box(.8,1.4,2,o.k,-20+i*5,7.2,fz+1.2);
    p.box(44,.6,48,'#4b4b4d',0,10.6,0);p.box(44,1.4,.6,shade(c,-.15),0,10.6,-23.7);
    // NYC wooden water tank on steel legs
    for(const[x,z]of[[-12,-12],[-6,-12],[-12,-6],[-6,-6]])p.box(.5,5,.5,'#3a3d40',x,11,z);p.box(8,.4,8,'#3a3d40',-9,15.8,-9);
    p.cyl(4.2,4.2,7,12,'#7a5a3e',-9,16.2,-9);for(const y of[17.6,20,22.4])p.cyl(4.3,4.3,.3,12,'#2e2e2e',-9,y,-9);
    p.add(new THREE.ConeGeometry(4.6,3,12),'#3d3a36',-9,24.7,-9);
    p.box(3,4,3,shade(c,-.1),14,10.6,-14);}}

Object.assign(BUILD,{
  stp1(p,v){stpFloor(p,v,0);},stp2(p,v){stpFloor(p,v,1);},stp3(p,v){stpFloor(p,v,2);},
  slabb(p,v){slFloor(p,v,'b');},slab(p,v){slFloor(p,v,'f');},slabt(p,v){slFloor(p,v,'t');},
  glsb(p,v){glFloor(p,v,'b');},gls(p,v){glFloor(p,v,'f');},glst(p,v){glFloor(p,v,'t');},
  tnb(p,v){tnFloor(p,v,'b');},tnf(p,v){tnFloor(p,v,'f');},tnt(p,v){tnFloor(p,v,'t');},
});


/* ================= Chicago street furniture, rebuilt ================= */
function rcyl(p,rt,rb,h,seg,c,x,y,z,rx=0,ry=0,rz=0){p.add(new THREE.CylinderGeometry(rt,rb,h,seg),c,x,y,z,rx,ry,rz);}
const IRON='#24272a',STEEL='#5d646b',ALU='#b9bfc5';GLASSY.add(ALU);
Object.assign(BUILD,{
  /* street light: v0 modern cobra-head on a tapered steel davit, v1 historic black post-top lantern */
  lamp(p,v){const g0=p.g0;p.g0=.25;
    if(!v){p.cyl(2.3,2.6,2.4,10,'#4a5056');p.cyl(1.9,2.1,.6,10,'#3d4247',0,2.4);
      p.cyl(.75,1.25,40,10,'#6a7177',0,3);
      limb(p,[0,42.6,0],[0,45.6,3],.72,.62,'#6a7177',8);limb(p,[0,45.6,3],[0,46.4,10],.62,.55,'#6a7177',8);
      p.add(new THREE.CapsuleGeometry(1.7,6,3,10).rotateX(Math.PI/2).scale(1.15,.55,1),'#7c838a',0,46.2,12.4);
      p.add(new THREE.PlaneGeometry(2.6,6.4).rotateX(Math.PI/2),'#fff4d0',0,45.15,12.6);p.box(.5,.5,1.4,'#3d4247',0,46.9,9.8);}
    else{p.cyl(2.6,3,1.6,12,IRON);p.cyl(2,2.4,4,12,IRON,0,1.6);for(let i=0;i<3;i++)p.cyl(2.5,2.5,.4,12,'#33373b',0,2+i*1.4);
      p.cyl(.9,1.4,30,8,IRON,0,5.6);p.cyl(1.6,1.6,.8,10,IRON,0,35.6);p.cyl(1.2,.9,3,10,IRON,0,36.4);
      p.cyl(2.6,2.2,7,8,'#fff1c4',0,39.4);for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;p.box(.35,7,.35,IRON,Math.sin(a)*2.5,39.4,Math.cos(a)*2.5);}
      p.cyl(.6,3.6,2.6,10,IRON,0,46.2);p.cyl(3.1,3.1,.6,10,IRON,0,46);p.ball(.7,IRON,0,49.2,0,1);}
    p.g0=g0;},
  /* balls: soccer (icosahedral panels), basketball (seams), beach ball (gores) */
  ball(p,v){const g0=p.g0;p.g0=.3;
    if(v===0){p.ball(5,'#f5f5f2',0,5,0,3);const ph=(1+Math.sqrt(5))/2;
      for(const[a,b,c]of[[0,1,ph],[0,-1,ph],[0,1,-ph],[0,-1,-ph],[1,ph,0],[-1,ph,0],[1,-ph,0],[-1,-ph,0],[ph,0,1],[-ph,0,1],[ph,0,-1],[-ph,0,-1]]){const l=Math.hypot(a,b,c),n=new THREE.Vector3(a/l,b/l,c/l);
        const g=new THREE.CircleGeometry(1.75,5);g.lookAt(n);p.add(g,'#1d1d1f',n.x*5.02,5+n.y*5.02,n.z*5.02);}}
    else if(v===1){p.ball(5,'#d7742f',0,5,0,3);for(const r of[0,Math.PI/2])p.add(new THREE.TorusGeometry(5.02,.16,4,32).rotateY(r),'#2a1e18',0,5,0);
      p.add(new THREE.TorusGeometry(5.02,.16,4,32).rotateX(Math.PI/2),'#2a1e18',0,5,0);}
    else{const g=new THREE.SphereGeometry(5,24,16).toNonIndexed(),P=g.attributes.position,C=new Float32Array(P.count*3),cs=['#e8443a','#f6f4ee','#2f7fd1','#f6f4ee','#f2c230','#f6f4ee'].map(c=>new THREE.Color(c)),w=new THREE.Color('#f6f4ee');
      for(let i=0;i<P.count;i+=3){let x=0,y=0,z=0;for(let j=0;j<3;j++){x+=P.getX(i+j);y+=P.getY(i+j);z+=P.getZ(i+j);}
        const a=Math.atan2(z,x),col=Math.abs(y/3)>4.3?w:cs[Math.floor(((a+Math.PI)/(2*Math.PI))*6)%6];for(let j=0;j<3;j++){C[(i+j)*3]=col.r;C[(i+j)*3+1]=col.g;C[(i+j)*3+2]=col.b;}}
      g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('aGloss',new THREE.BufferAttribute(new Float32Array(P.count).fill(.5),1));p.add(g,null,0,5,0);}
    p.g0=g0;},
  /* Chicago park bench: green wooden slats on black cast-iron ends with armrests */
  bench(p){const wd='#3f6b45',g0=p.g0;p.g0=.1;
    for(let i=0;i<4;i++)p.box(26,.7,1.7,shade(wd,i%2?.04:0),0,4.6,-2.6+i*1.85);
    for(let i=0;i<3;i++)p.add(new THREE.BoxGeometry(26,1.5,.6),shade(wd,i%2?.04:0),0,7+i*1.9,-3.9-i*.35,-.22,0,0);
    for(const x of[-12.2,12.2]){p.box(1,4.6,1,IRON,x,0,2.6);p.box(1,10.6,1,IRON,x,0,-3.6);p.box(1,.9,7.4,IRON,x,4,-.6);
      p.box(1,.8,6.6,IRON,x,8.4,-.4);p.box(1,4.2,.9,IRON,x,4.4,2.6);p.box(1.6,.5,1.6,IRON,x,0,2.6);p.box(1.6,.5,1.6,IRON,x,0,-3.6);}
    p.box(.8,.8,6.6,IRON,0,3.8,-.6);p.g0=g0;},
  /* city litter basket: dark green steel slats, domed lid with side openings, concrete pad */
  trash(p){const c='#2f4a3d',g0=p.g0;p.g0=.15;p.cyl(6.4,6.4,.6,14,'#a9a59c');
    p.cyl(5.2,5,11.6,16,shade(c,-.25),0,.6);
    for(let i=0;i<16;i++){const a=i/16*Math.PI*2;p.box(1.5,11,.5,c,Math.sin(a)*5.3,.9,Math.cos(a)*5.3,0,a);}
    for(const y of[1,6,11.4])p.add(new THREE.TorusGeometry(5.5,.3,4,20).rotateX(Math.PI/2),shade(c,-.1),0,y,0);
    p.cyl(5.9,5.9,.6,16,shade(c,-.1),0,12.2);p.add(new THREE.SphereGeometry(5.8,16,6,0,Math.PI*2,0,Math.PI/2),c,0,12.6,0);
    for(const s of[-1,1])p.box(4.6,2.2,.4,'#121414',0,13.6,s*5.2);p.ball(.8,shade(c,-.1),0,18.3,0,1);p.g0=g0;},
  /* cats: lean body, real head with ears, curved tail; orange tabby, grey, black */
  cat(p,v){const c=['#d98a3d','#8d939b','#26262b'][v],c2=['#f1d6b0','#c9ccd1','#3a3a40'][v],g0=p.g0;p.g0=.05;
    p.add(new THREE.CapsuleGeometry(2.3,6.4,4,10).rotateZ(Math.PI/2).scale(1,1,.82),c,0,6.4,0);
    p.add(new THREE.SphereGeometry(2.1,10,8).scale(1.1,.9,.86),c2,-3.6,5.7,0);
    for(const[x,z]of[[3.3,1.1],[3.3,-1.1],[-3.2,1.1],[-3.2,-1.1]]){limb(p,[x,5,z],[x+(x>0?.3:-.2),.6,z],.75,.55,c,6);p.ball(.75,c2,x+(x>0?.5:-.1),.6,z,1,1.2,.6,1);}
    p.add(new THREE.SphereGeometry(2.6,12,10).scale(1,.92,.95),c,6.2,9,0);p.add(new THREE.SphereGeometry(1.4,8,6).scale(1,.75,1.1),c2,7.9,8.2,0);
    for(const z of[-1,1]){p.add(new THREE.ConeGeometry(1.1,2.2,4).rotateX(z*.25),c,5.9,11.6,z*1.5);p.add(new THREE.ConeGeometry(.6,1.3,4).rotateX(z*.25),'#d99a9a',6.25,11.4,z*1.5);
      p.ball(.55,['#9bbf3a','#d9b23a','#e2c34a'][v],8.1,9.6,z*1,1);p.ball(.3,'#111',8.5,9.6,z*.95,1);}
    p.ball(.35,'#d98a8a',9.3,8.6,0,1);
    let a=[-6.6,6.4,0];for(let i=1;i<=6;i++){const t=i/6,b=[-6.6-Math.sin(t*1.6)*4,6.4+t*7.5,Math.sin(t*2.2)*1.2];limb(p,a,b,.62,.55,c,5);a=b;}p.ball(.6,c,a[0],a[1],a[2],1);
    p.g0=g0;},
  /* bicycles: v0 blue bike-share step-through with basket, v1 red road bike */
  bike(p,v){const fr=v?'#b8262c':'#2f8fd0',g0=p.g0;p.g0=.35;
    for(const x of[-7.2,7.2]){p.add(new THREE.TorusGeometry(4.3,.55,6,24),'#1d1f22',x,4.9,0);p.add(new THREE.TorusGeometry(3.7,.18,4,24),ALU,x,4.9,0);
      for(let i=0;i<6;i++){const a=i/6*Math.PI;p.add(new THREE.BoxGeometry(.12,7.4,.12),'#c9cdd1',x,4.9,0,0,0,a);}rcyl(p,.5,.5,1.2,8,ALU,x,4.9,0,Math.PI/2);}
    const B=[-7.2,4.9,0],F=[7.2,4.9,0],BB=[-.6,4.4,0],ST=v?[-2.8,11.6,0]:[-2.4,10.6,0],HT=v?[5.2,11.6,0]:[4.6,11.6,0],HB=[5.6,8.4,0];
    if(v){limb(p,BB,ST,.42,.42,fr,6);limb(p,ST,HT,.38,.38,fr,6);limb(p,BB,HB,.45,.42,fr,6);}
    else{limb(p,BB,ST,.55,.55,fr,6);limb(p,BB,[4.8,9.6,0],.7,.6,fr,6);limb(p,[4.8,9.6,0],HT,.5,.45,fr,6);}
    for(const z of[-.5,.5]){limb(p,B,BB,.3,.3,fr,5);limb(p,B,ST,.3,.3,fr,5);}
    limb(p,HT,HB,.38,.4,fr,6);limb(p,HB,F,.3,.3,ALU,5);limb(p,[5.6,8.4,.6],F,.28,.28,ALU,5);
    limb(p,ST,[ST[0]-.4,ST[1]+1.6,0],.3,.3,ALU,5);p.add(new THREE.CapsuleGeometry(.9,2.2,2,6).rotateZ(Math.PI/2).scale(1,.55,1.1),'#1d1f22',ST[0]-.2,ST[1]+2,0);
    limb(p,HT,[HT[0]-.2,HT[1]+1.2,0],.3,.3,ALU,5);limb(p,[HT[0]-.4,HT[1]+1.3,-2.6],[HT[0]-.4,HT[1]+1.3,2.6],.28,.28,v?'#1d1f22':ALU,5);
    p.add(new THREE.TorusGeometry(1.6,.25,4,14),ALU,BB[0],BB[1],.6);limb(p,[BB[0],BB[1],1],[BB[0]+1.4,BB[1]-2.2,1.2],.25,.25,'#2a2d30',4);p.box(1.8,.4,1,'#1d1f22',BB[0]+1.6,BB[1]-2.4,1.6);
    if(!v){p.box(4.6,3,5.4,'#3a3d40',8.6,10.8,0);p.box(4,.3,4.8,'#2a2d30',8.6,10.8,0);p.add(new THREE.CylinderGeometry(4.6,4.6,1.2,14,1,true,-1.2,2.4).rotateZ(Math.PI/2),fr,7.2,9.8,0);
      p.add(new THREE.CylinderGeometry(4.6,4.6,1.2,14,1,true,-1.2,2.4).rotateZ(Math.PI/2),fr,-7.2,9.8,0);}
    p.g0=g0;},
  /* Chicago signal: dark mast pole with mast arm, two 3-lens heads with backplates, pedestrian head, street-name blade */
  tlight(p,v){const sx=v?-1:1,c='#2d3236',g0=p.g0;p.g0=.25;
    p.cyl(2.4,2.8,1.4,10,'#9c988f');p.cyl(1.5,1.8,44,10,c,0,1.4);p.cyl(1.8,1.8,1,10,c,0,44.6);
    limb(p,[0,42.5,0],[sx*34,44.8,0],1,.55,c,8);limb(p,[0,37,0],[sx*10,42.6,0],.45,.4,c,6);
    for(const x of[sx*16,sx*30]){p.box(.5,2.8,.5,c,x,41.6,0);p.box(8.2,17,.5,'#151718',x,26.6,-1.6);p.box(9,17.8,.3,'#e3c23c',x,26.2,-1.95);
      p.box(5.2,15,4.6,'#1c1f22',x,27.6,0);
      [['#4a1a16',40],['#5a4a1c',35.1],['#3fe08f',30.2]].forEach(([lc,y])=>{p.add(new THREE.CircleGeometry(1.75,14),lc,x,y,2.32);p.box(4.4,.3,2.2,'#1c1f22',x,y+1.9,3.4);for(const e of[-1,1])p.box(.25,2,2.2,'#1c1f22',x+e*2.1,y-.2,3.4);});}
    p.box(10,2.4,.3,'#1f6b3d',sx*7,39.6,1);p.plane(9,1.2,'#f2f2ee',sx*7,40.2,1.17);
    p.box(4.2,4.6,3.6,'#1c1f22',sx*-2.2,22,0);p.add(new THREE.PlaneGeometry(3.2,3.4),'#f0a050',sx*-2.2,24.3,1.82);
    p.box(2.6,3.4,2.2,'#e3c23c',sx*-1.6,10,0);rcyl(p,.6,.6,.4,8,'#2a2a2a',sx*-1.6,11.7,1.2,Math.PI/2);
    p.g0=g0;},
  /* Chicago fire hydrant: silver Waterous-style barrel, domed bonnet, pentagon nut, capped nozzles with chains */
  hydrant(p){const c=ALU,dk='#8d949b',g0=p.g0;p.g0=.45;
    p.cyl(4.3,4.6,1,14,dk);p.cyl(3.6,3.9,.9,14,c,0,1);for(let i=0;i<8;i++){const a=i/8*Math.PI*2;p.cyl(.35,.35,.5,6,dk,Math.sin(a)*3.4,1.9,Math.cos(a)*3.4);}
    p.cyl(3,3.2,7.8,16,c,0,1.9);p.cyl(3.6,3.4,.9,16,dk,0,9.7);
    p.add(new THREE.SphereGeometry(3.4,16,8,0,Math.PI*2,0,Math.PI/2),c,0,10.5,0);p.cyl(1.2,1.4,1.4,5,dk,0,13.6);
    for(const s of[-1,1]){rcyl(p,1.25,1.25,2.4,12,c,s*3.6,6.6,0,0,0,Math.PI/2);rcyl(p,1.5,1.5,.9,6,dk,s*5.2,6.6,0,0,0,Math.PI/2);
      p.add(new THREE.TorusGeometry(1.1,.12,3,10,Math.PI).rotateY(Math.PI/2),'#6d7379',s*4.4,5.4,1.2);}
    rcyl(p,1.9,1.9,2.6,14,c,0,5.6,3.2,Math.PI/2);rcyl(p,2.2,2.2,1,6,dk,0,5.6,4.9,Math.PI/2);
    p.g0=g0;},
});
VARIANTS.lamp=2;


/* ================= Chicago City Hall – County Building (121 N LaSalle): granite base, giant Corinthian colonnades, attic, cornice, rooftop garden ================= */
BUILD.cityhall=function(p){const g0=p.g0;p.g0=.08;
  const W=150,D=166,gr='#9a968c',st='#b6b1a5',wl='#aaa498',dk='#22262a',cap='#cfc9bc';
  gBox(p,W+12,2.4,D+12,'#9d998f',0,0,0,0,.05);                                       // granite plinth / sidewalk step
  gBox(p,W+4,22,D+4,gr,0,2.4,0,0,.2);                                                 // rusticated base (2 storeys)
  gBox(p,W-6,74,D-6,wl,0,24.4,0,0,.05);                                               // main block behind the columns
  const faces=[{x:0,z:(D+4)/2,r:0,L:W+4,n:10},{x:(W+4)/2,z:0,r:Math.PI/2,L:D+4,n:11},{x:0,z:-(D+4)/2,r:Math.PI,L:W+4,n:10},{x:-(W+4)/2,z:0,r:-Math.PI/2,L:D+4,n:11}];
  faces.forEach((F,fi)=>{const L=F.L,inF={x:F.x*(W-6)/(W+4),z:F.z*(D-6)/(D+4),r:F.r};
    for(let i=0;i<6;i++)fPl(p,F,0,4.2+i*3.4,.03,L-.4,.35,shade(gr,-.25));            // rustication joints
    // arched entrances: five on LaSalle (west) and Clark (east), three on Randolph / Washington
    const na=(fi%2)?5:3;for(let i=0;i<na;i++){const ox=(i-(na-1)/2)*15;
      fBox(p,F,ox,9.6,.1,10.4,14.6,.6,shade(gr,-.12));fPl(p,F,ox,8.6,.42,7.6,11.4,dk);
      p.add(new THREE.CircleGeometry(3.8,12,0,Math.PI),dk,F.x+Math.sin(F.r)*.43+Math.cos(F.r)*ox,14.3,F.z+Math.cos(F.r)*.43-Math.sin(F.r)*ox,0,F.r,0);
      fPl(p,F,ox,9,.45,6.8,1,'#7d6a4a');fBox(p,F,ox,17.6,.5,2,2.6,1,cap);}
    for(const s of[-1,1])for(let i=0;i<3;i++){const ox=s*((na-1)/2*15+14+i*10);if(Math.abs(ox)>L/2-6)continue;fPl(p,F,ox,7,.04,4,4.8,BGLASS);fPl(p,F,ox,16,.04,4,4.8,BGLASS);}
    fBox(p,F,0,23.6,.6,L+1.2,1.8,1.8,st);                                               // belt course / column stylobate
    // window grid on the wall behind the colonnade, attic windows above the entablature
    const nb=F.n,step=(L-22)/nb;
    for(let i=0;i<nb;i++){const ox=-(L-22)/2+step*(i+.5);
      for(const y of[28,39,50])fPl(p,inF,ox,y+3.6,.05,step*.46,7.2,BGLASS);
      for(const y of[74.5,81.5,88.5])fPl(p,inF,ox,y+2.4,.05,step*.42,4.8,BGLASS);}
    // giant Corinthian columns between solid corner pavilions
    for(let i=0;i<=nb;i++){const ox=-(L-22)/2+step*i,s=Math.sin(F.r),c=Math.cos(F.r),x=F.x-ox*0+ox*c-2.4*s,z=F.z-ox*s-2.4*c;
      p.box(7.4,1.6,7.4,st,x,24.4,z);p.cyl(2.9,3.2,1.4,12,st,x,26,z);
      p.cyl(2.75,3.05,33.6,14,st,x,27.4,z);
      p.cyl(3.6,2.75,3.2,12,cap,x,61,z);p.box(7.6,1.2,7.6,cap,x,64.2,z);}
    for(const s of[-1,1]){fBox(p,F,s*(L/2-5),44.6,-2.5,10,40,5,shade(st,-.04));fPl(p,F,s*(L/2-5),46,.02,4.6,8,BGLASS);fBox(p,F,s*(L/2-5),41.6,.3,6.4,.7,1,cap);}
    // entablature: architrave, frieze, cornice; attic storey; crowning cornice with dentils + parapet
    fBox(p,F,0,66.8,-1.8,L+1,2.8,7.2,st);fBox(p,F,0,69.6,-2,L+1,2.8,6.8,shade(st,.04));fBox(p,F,0,72.3,-1.4,L+2.4,1.4,8.6,cap);
    for(let i=0;i<Math.floor(L/5);i++)fBox(p,F,-L/2+2.5+i*5,93.4,-4,1.4,1.2,2,cap);
    fBox(p,F,0,95.2,-3,L+1,2.4,6.4,cap);fBox(p,F,0,97.8,-5.4,L-9,3,1.2,st);});
  // roof: City Hall (west) half is the famous rooftop garden; County (east) half gravel + penthouses; light courts
  p.box(W-6,.6,D-6,'#5f6164',0,98.4,0);
  p.add(new THREE.PlaneGeometry(W/2-10,D-22).rotateX(-Math.PI/2),'#4f7a3a',-W/4+1,99.05,0);
  for(let i=0;i<14;i++){const x=-W/4+1+(hsh(i,3)-.5)*(W/2-22),z=(hsh(i,7)-.5)*(D-40);p.ball(2.4+hsh(i,9)*2.2,['#3f6f33','#5a8a3e','#6f9a46','#c9b14a'][i%4],x,100.6,z,1,1,.7,1);}
  for(const z of[-30,30])p.add(new THREE.PlaneGeometry(W/2-14,2.4).rotateX(-Math.PI/2),'#c9bfa6',-W/4+1,99.1,z);
  for(const[x,z]of[[W/4,-D/4],[W/4,D/4]])p.box(26,.5,34,'#1d2023',x,98.9,z);
  p.box(22,9,18,shade(wl,-.05),W/4,98.9,0);p.box(10,5,10,'#a9adb0',W/4-14,98.9,-42);
  // flagpoles with the Chicago flag out front on LaSalle
  for(const s of[-1,1]){const fx=-(W+4)/2-9,fz=s*22;p.box(2.4,1,2.4,'#7a776f',fx,0,fz);p.cyl(.3,.38,38,6,'#d9dcdf',fx,1,fz);p.ball(.7,'#c9a54a',fx,39.4,fz,1);
    const fl=new THREE.PlaneGeometry(13,8.4);p.add(fl,'#f7f7f4',fx,34.4,fz+6.6,0,-Math.PI/2,0);
    for(const y of[36.1,32.7])p.add(new THREE.PlaneGeometry(13,1.4),'#7cc3e8',fx-.02,y,fz+6.6,0,-Math.PI/2,0);
    for(let i=0;i<4;i++)p.add(new THREE.CircleGeometry(.7,6),'#d6263a',fx-.04,34.4,fz+6.6-3.6+i*2.4,0,-Math.PI/2,0);}
  p.g0=g0;};


/* ================= boats: lofted hulls, six realistic types ================= */
/* hull lofted from 16 stations (bow at +x). bands: boot-top at the waterline, topsides, sheer stripe; flat deck on top */
function hullGeo(L,B,D,c,o={}){const n=18,tr=o.transom??.78,rake=o.rake??.12,sheer=o.sheer??.25,fl=o.flare??.84,gl=o.gloss??.55;
  const pos=[],col=[],gls=[],idx=[],C=k=>new THREE.Color(k);
  const hb=u=>u<.12?B/2*(tr+(1-tr)*u/.12):u<.55?B/2:B/2*Math.pow(Math.max(0,1-Math.pow((u-.55)/.45,1.7)),.62);
  const top=u=>D*(1+sheer*u*u);
  const bands=[[0,.16,c.boot],[.16,.78,c.hull],[.78,1,c.stripe||c.hull]];
  const vert=(x,y,z,cc,g)=>{pos.push(x,y,z);col.push(cc.r,cc.g,cc.b);gls.push(g);return pos.length/3-1;};
  for(const s of[-1,1])for(const[f0,f1,cs]of bands){const cc=C(cs),base=pos.length/3;
    for(let i=0;i<n;i++){const u=i/(n-1),x=-L/2+u*L,Dt=top(u);
      for(const f of[f0,f1]){const y=Dt*f,w=hb(u)*(fl+(1-fl)*f),xs=x-rake*L*(1-f)*Math.pow(u,4);vert(xs,y,s*w,cc,gl);}}
    for(let i=0;i<n-1;i++){const a=base+i*2,b=a+2;if(s>0)idx.push(a,b,b+1,a,b+1,a+1);else idx.push(a,a+1,b+1,a,b+1,b);}}
  // deck
  const dc=C(c.deck||'#e9e5dc'),db=pos.length/3;
  for(let i=0;i<n;i++){const u=i/(n-1),x=-L/2+u*L,y=top(u),w=Math.max(.01,hb(u));vert(x,y,-w,dc,.12);vert(x,y,w,dc,.12);}
  for(let i=0;i<n-1;i++){const a=db+i*2,b=a+2;idx.push(a,a+1,b,b,a+1,b+1);}
  // transom
  const tc=C(c.hull),tb=pos.length/3,w0=hb(0);for(const[y,w]of[[0,w0*fl],[D,w0]]){vert(-L/2,y,-w,tc,gl);vert(-L/2,y,w,tc,gl);}idx.push(tb,tb+1,tb+2,tb+1,tb+3,tb+2);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('aGloss',new THREE.Float32BufferAttribute(gls,1));g.setIndex(idx);g.computeVertexNormals();return g;}
function hull(p,L,B,D,c,o){p.add(hullGeo(L,B,D,c,o),null,0,0,0);return{L,B,D};}
function wake(p,L,B,big=1){const fo='#f4f8f7';for(const s of[-1,1]){for(const[k,w]of[[0,.7],[1,.45]])p.add(new THREE.PlaneGeometry(L*(.5+k*.35)*big,w*big).rotateX(-Math.PI/2).rotateY(s*(.26+k*.06)),fo,-L/2-L*(.22+k*.2)*big,.14,s*(B*.32+L*(.06+k*.07)*big));
    p.add(new THREE.PlaneGeometry(L*.18,.55).rotateX(-Math.PI/2).rotateY(s*.45),fo,L*.36,.15,s*B*.36);}
  for(let i=0;i<3;i++)p.add(new THREE.PlaneGeometry(L*.1,B*(.5-i*.1)).rotateX(-Math.PI/2),fo,-L/2-L*(.06+i*.12)*big,.13,(i%2?.6:-.6));}
function sail2(p,a,b,c,col){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...b],3));g.computeVertexNormals();p.add(g,col,0,0,0);}
const sideF=(x,z,s)=>({x,z:s*z,r:s>0?0:Math.PI});

Object.assign(BUILD,{
  /* runabout: deep-V hull, wrap windshield, console, seats, outboard */
  speedboat(p,v){const c=[{boot:'#1e2a44',hull:'#f4f3ef',stripe:'#b8262c'},{boot:'#26282b',hull:'#f4f3ef',stripe:'#2f6fb8'},{boot:'#3a3d40',hull:'#2b4f7a',stripe:'#f4f3ef'}][v],g0=p.g0;p.g0=.4;
    hull(p,34,12,4,c,{rake:.18,sheer:.35,transom:.84});
    p.box(9,.5,9.4,'#d9d2c3',-6,4.1,0);p.box(4,2.6,4,'#ecebe6',2.4,4.2,-2.2);
    const ws=new THREE.CylinderGeometry(5.4,5.4,2.8,16,1,true,Math.PI*.25,Math.PI*.5);p.add(ws,'#3c5566',-.6,6.2,0,0,0,.35);
    for(const z of[-2.6,2.6]){p.box(3.2,1.2,3.2,'#e8e2d6',-2.6,4.4,z);p.box(.9,3,3.2,'#e8e2d6',-4.4,5.4,z);}
    p.box(3,1.2,8,'#e8e2d6',-11,4.4,0);
    p.box(3,4.6,3.4,'#1d1f22',-18.2,1.6,0);p.box(3.6,2,3.8,'#1d1f22',-18.4,6,0);p.box(1,4,1,'#2a2d30',-18.4,-1.4,0);
    for(const s of[-1,1])limb(p,[4,4.8,s*4.6],[14.5,5.6,s*1.4],.18,.18,ALU,4);
    wake(p,34,12,1.3);p.g0=g0;},
  /* sloop: cabin trunk, mast, boom, mainsail + jib, standing rigging, tiller */
  sailboat(p,v){const c=[{boot:'#1e2a44',hull:'#f5f4f0',stripe:'#1e2a44',deck:'#e8e2d4'},{boot:'#7a1e22',hull:'#1d2b45',stripe:'#d9c9a0',deck:'#e8e2d4'},{boot:'#26282b',hull:'#20463a',stripe:'#f2efe6',deck:'#e8e2d4'}][v],g0=p.g0;p.g0=.35;
    hull(p,40,13,3.6,c,{rake:.2,sheer:.22,transom:.7});
    p.box(14,2.6,8,'#f2f0ea',1,3.9,0);p.box(14.6,.4,8.6,'#e2ddd2',1,6.5,0);for(const s of[-1,1])for(const x of[-3,1,5])fPl(p,sideF(x,4,s),0,5.2,.03,2.6,1,'#2b3d4a');
    p.box(10,.4,9,'#b58a5a',-12,4,0);limb(p,[-19,4.6,0],[-14,5.6,0],.25,.25,'#8a6440',4);
    const mx=5;p.cyl(.45,.38,48,8,'#d8dcdf',mx,6.9);limb(p,[mx,11,0],[-15,11.6,0],.35,.3,'#c9cdd1',6);
    sail2(p,[mx-.4,12,0],[mx-.4,53,0],[-14.6,12,0],'#f4f1e8');sail2(p,[mx+.6,46,0],[18.6,5.4,0],[mx+1,9,0],'#ece8de');
    limb(p,[mx,54,0],[19.6,4.4,0],.08,.08,'#8a9096',3);limb(p,[mx,54,0],[-19.6,4,0],.08,.08,'#8a9096',3);
    for(const s of[-1,1]){limb(p,[mx,40,0],[mx-1,4.6,s*6],.07,.07,'#8a9096',3);limb(p,[mx,30,0],[mx+1.6,30,s*3.2],.12,.12,'#d8dcdf',3);}
    wake(p,40,13,.8);p.g0=g0;},
  /* harbour tug: heavy bow fenders, tyres, deckhouse + raised wheelhouse, stack, towing bitt */
  tug(p,v){const hc=['#a8322d','#1f3a5f','#2f5e3e'][v],c={boot:'#151617',hull:hc,stripe:'#f2efe6',deck:'#6e6a64'},g0=p.g0;p.g0=.3;
    hull(p,46,18,6,c,{rake:.05,sheer:.3,transom:.9,flare:.92});
    p.add(new THREE.TorusGeometry(8.6,1.6,8,20,Math.PI*.9).rotateX(Math.PI/2).rotateY(-Math.PI*.45),'#1b1c1d',13.6,6.6,0);
    for(const s of[-1,1])for(let i=0;i<5;i++)p.add(new THREE.TorusGeometry(1.6,.6,6,12),'#1b1c1d',-14+i*6,3.4,s*8.9);
    p.box(20,6,13,'#f1eee6',2,6,0);p.box(21,.6,14,'#d9d4c8',2,12,0);for(const s of[-1,1])for(let i=0;i<4;i++)fPl(p,sideF(-5+i*4.6,6.5,s),0,9,.02,2.2,2.2,'#2e3e48');
    p.box(10,5.4,12,'#f1eee6',6,12.6,0);p.box(11,.6,13,'#2a2d30',6,18,0);
    const F={x:11,z:0,r:Math.PI/2};fPl(p,F,0,15.6,.02,10.6,2.8,BGLASS);for(const s of[-1,1])fPl(p,sideF(6,6,s),0,15.6,.02,8.4,2.8,BGLASS);
    p.box(3.4,8,3.4,hc,-4,12,0);p.box(3.6,1.4,3.6,'#151617',-4,20,0);p.box(3.5,1,3.5,'#f2efe6',-4,17,0);
    p.cyl(.25,.25,8,5,'#d8dcdf',7,18.6);p.box(4,.3,.3,'#d8dcdf',7,24,0);p.ball(.5,'#f6d44a',7,26.8,0,1);
    p.cyl(1.2,1.4,2.4,10,'#2a2d30',-16,6);p.box(3,.6,.6,'#2a2d30',-16,8,0);
    wake(p,46,18,.9);p.g0=g0;},
  /* Chicago-style yellow water taxi: long glazed cabin, open roof deck with rail */
  watertaxi(p){const c={boot:'#151617',hull:'#f2c12e',stripe:'#151617',deck:'#d9d4c8'},g0=p.g0;p.g0=.35;
    hull(p,56,16,4,c,{rake:.1,sheer:.18,transom:.86,flare:.9});
    p.box(38,7,13,'#f2c12e',-2,4.3,0);p.box(39,.6,14,'#f4f2ec',-2,11.3,0);
    for(const s of[-1,1]){fPl(p,sideF(-2,6.5,s),0,8.4,.02,35,3.6,BGLASS);for(let i=0;i<9;i++)fPl(p,sideF(-19+i*4.25,6.5,s),0,8.4,.04,.35,3.6,'#1d1f22');}
    p.add(new THREE.PlaneGeometry(12,3.8),BGLASS,17.05,8.6,0,0,Math.PI/2,0);p.add(new THREE.PlaneGeometry(12,3.6),BGLASS,-21.05,8.4,0,0,-Math.PI/2,0);
    for(const s of[-1,1]){p.box(36,.3,.3,'#d8dcdf',-2,14.4,s*6.6);for(let i=0;i<7;i++)p.box(.25,2.6,.25,'#d8dcdf',-19+i*5.8,11.9,s*6.6);}
    for(let i=0;i<5;i++)p.box(2,1.6,10,'#3a6fb0',-14+i*5.4,11.9,0);
    p.cyl(.2,.2,6,4,'#d8dcdf',-24,4);p.add(new THREE.PlaneGeometry(3,2),'#f7f7f4',-25.5,9,0,0,0,0);p.add(new THREE.PlaneGeometry(3,.5),'#7cc3e8',-25.5,9.4,.01,0,0,0);
    wake(p,56,16,.9);p.g0=g0;},
  /* architecture tour boat: navy hull, glazed lower saloon, open upper deck with bench rows, small pilot house */
  tourboat(p){const c={boot:'#151617',hull:'#1d2b45',stripe:'#f4f2ec',deck:'#cfcac0'},g0=p.g0;p.g0=.35;
    hull(p,80,22,4.4,c,{rake:.1,sheer:.15,transom:.88,flare:.92});
    p.box(58,6.4,19,'#f4f2ec',-4,4.6,0);p.box(60,.6,20.6,'#1d2b45',-4,11,0);
    for(const s of[-1,1]){fPl(p,sideF(-4,9.5,s),0,8,.02,54,3.4,BGLASS);for(let i=0;i<12;i++)fPl(p,sideF(-30+i*4.75,9.5,s),0,8,.04,.4,3.4,'#f4f2ec');}
    p.add(new THREE.PlaneGeometry(16,3.2),BGLASS,25.05,8.2,0,0,Math.PI/2,0);
    for(const s of[-1,1]){p.box(58,.35,.35,'#e6e8ea',-4,14.6,s*9.9);p.box(58,2.4,.2,'#e6e8ea',-4,11.6,s*9.9);}
    for(let i=0;i<9;i++)for(const s of[-1,1]){p.box(2.2,1.2,7.4,'#2f4f7a',-26+i*5,11.6,s*4.8);p.box(.6,2.2,7.4,'#2f4f7a',-27+i*5,11.6,s*4.8);}
    p.box(8,5,12,'#f4f2ec',19,11.6,0);p.box(8.6,.5,12.6,'#1d2b45',19,16.6,0);p.add(new THREE.PlaneGeometry(10.6,2.6),BGLASS,23.05,14.4,0,0,Math.PI/2,0);
    p.box(14,.4,20,'#f4f2ec',-28,17.4,0);for(const[x,z]of[[-34.6,-9.6],[-34.6,9.6],[-21.4,-9.6],[-21.4,9.6]])p.cyl(.25,.25,6,4,'#d8dcdf',x,11.6,z);
    wake(p,80,22,.7);p.g0=g0;},
  /* motor yacht: tiered white superstructure with dark window bands, flybridge, radar arch, swim platform */
  yacht(p,v){const c=[{boot:'#1e2a44',hull:'#f6f5f2',stripe:'#f6f5f2',deck:'#c8a77a'},{boot:'#26282b',hull:'#2d3138',stripe:'#d9dde0',deck:'#c8a77a'}][v],g0=p.g0;p.g0=.5;
    hull(p,72,20,5.2,c,{rake:.22,sheer:.28,transom:.86});
    p.box(6,1,18,'#c8a77a',-38,1.4,0);
    p.box(40,6.6,16,'#f6f5f2',-4,5.6,0);p.add(new THREE.BoxGeometry(10,6.6,16).translate(0,3.3,0),'#f6f5f2',16.5,5.6,0,0,0,.42);
    for(const s of[-1,1]){fPl(p,sideF(-4,8.02,s),0,9,.02,38,2.6,'#1f2c35');fPl(p,sideF(-14,8.02,s),0,6.4,.02,10,.9,'#1f2c35');}
    p.add(new THREE.PlaneGeometry(14,3).rotateX(-.5),'#1f2c35',17.6,10.4,0,0,Math.PI/2,0);
    p.box(26,4.4,14,'#f6f5f2',-8,12.2,0);p.box(27,.5,15,'#e8e6e0',-8,16.6,0);for(const s of[-1,1])fPl(p,sideF(-8,7.02,s),0,14.4,.02,22,1.8,'#1f2c35');
    for(const s of[-1,1])limb(p,[-12,17,s*6.4],[-16,24,s*3],.5,.45,'#f6f5f2',6);p.box(4,.8,7,'#f6f5f2',-16,23.6,0);p.cyl(1.6,1.6,.6,12,'#d8dcdf',-16,24.4,0);
    p.box(10,.4,12,'#f6f5f2',-30,9,0);for(const s of[-1,1])p.box(26,.3,.3,ALU,-22,12.2,s*7.6);
    wake(p,72,20,.8);p.g0=g0;},
});
Object.assign(VARIANTS,{speedboat:3,sailboat:3,tug:3,yacht:2});

/* ================= sailing: rivers (two-way lanes, U-turn at the ends) and open water (cruise + steer clear of shore) ================= */
const BOAT_K=new Set(['speedboat','sailboat','tug','watertaxi','tourboat','yacht']);
const isWet=(x,y)=>{if(x<70||y<70||x>W-70||y>W-70)return false;const m=maskAt(x,y);return m===0||m===2;};
function riverInfo(i){const G=CITYGEO,R=G.rivers[i];if(!R._c){const c=[0];for(let k=1;k<R.pts.length;k++)c.push(c[k-1]+Math.hypot(R.pts[k][0]-R.pts[k-1][0],R.pts[k][1]-R.pts[k-1][1]));R._c=c;}return R;}
function sail(o,dt){const S=o.sail;let hx,hy;
  if(S.r!==undefined){const R=riverInfo(S.r),C=R._c,Lt=C[C.length-1];S.s+=S.dir*S.sp*dt;
    let q=ptAt(R.pts,C,S.s);if(S.s<40||S.s>Lt-40||!isWet(q[0]+q[2]*S.dir*60,q[1]+q[3]*S.dir*60)){S.dir*=-1;S.s=clamp(S.s,40,Lt-40);}
    S.lo+=((S.dir*R.w*.22)-S.lo)*Math.min(1,dt*.6);q=ptAt(R.pts,C,S.s);
    o.x=q[0]-q[3]*S.lo;o.y=q[1]+q[2]*S.lo;hx=q[2]*S.dir;hy=q[3]*S.dir;}
  else{let a=S.a;const ahead=(d,da=0)=>isWet(o.x+Math.cos(a+da)*d,o.y+Math.sin(a+da)*d);
    if(!ahead(80)||!ahead(50,.35)||!ahead(50,-.35)){if(!S.turn)S.turn=ahead(80,.9)?1:ahead(80,-.9)?-1:(Math.random()<.5?1:-1);a+=S.turn*1.1*dt;}
    else{S.turn=0;S.wob=(S.wob||0)+dt;a+=Math.sin(S.wob*.23+o.spin*7)*.05*dt;}
    S.a=a;const sp=ahead(30)?S.sp:S.sp*.15;o.x+=Math.cos(a)*sp*dt;o.y+=Math.sin(a)*sp*dt;hx=Math.cos(a);hy=Math.sin(a);}
  const k=Math.min(1,dt*2.5);o.hx=(o.hx??hx)+(hx-(o.hx??hx))*k;o.hy=(o.hy??hy)+(hy-(o.hy??hy))*k;const l=Math.hypot(o.hx,o.hy)||1;
  const sp=S.sp;o.vx=o.hx/l*sp;o.vy=o.hy/l*sp;}
function resyncSail(o){const S=o.sail;if(S.r===undefined){S.a=Math.atan2(o.vy||Math.sin(S.a),o.vx||Math.cos(S.a));return;}
  const R=riverInfo(S.r),C=R._c;let b=1e9;for(let i=0;i<R.pts.length-1;i++){const q=projSeg(o.x,o.y,R.pts[i][0],R.pts[i][1],R.pts[i+1][0],R.pts[i+1][1]);if(q.d<b){b=q.d;S.s=C[i]+Math.hypot(q.x-R.pts[i][0],q.y-R.pts[i][1]);}}}
const RIVER_BOATS=[['tourboat',3],['watertaxi',2],['speedboat',2],['tug',1]],OPEN_BOATS=[['sailboat',4],['speedboat',3],['yacht',2],['tug',1],['watertaxi',.6]];
let BOAT_N=0;
function newBoat(where){const G=CITYGEO;if(!G)return null;
  if(where==='river'){const rs=G.rivers.map((r,i)=>i).filter(i=>G.rivers[i].w>=50);if(!rs.length)return null;
    for(let t=0;t<30;t++){const i=pick(rs),R=riverInfo(i),C=R._c,s=rnd(80,C[C.length-1]-80),q=ptAt(R.pts,C,s),dir=Math.random()<.5?1:-1,lo=dir*R.w*.22,x=q[0]-q[3]*lo,y=q[1]+q[2]*lo;
      if(!isWet(x,y))continue;const k=R.w>200?wpick(OPEN_BOATS):wpick(RIVER_BOATS);if(T[k].d>R.w*.5)continue;
      return [k,x,y,{moving:true,sail:{r:i,s,dir,lo,sp:rnd(22,34)*(k==='speedboat'?1.5:1)}}];}}
  else for(let t=0;t<200;t++){const x=rnd(120,W-120),y=rnd(120,W-120);if(maskAt(x,y)!==0)continue;
    let ok=true;for(let a=0;a<8&&ok;a++)ok=isWet(x+Math.cos(a*.785)*90,y+Math.sin(a*.785)*90);if(!ok)continue;
    const k=wpick(OPEN_BOATS);return [k,x,y,{moving:true,sail:{a:rnd(0,TAU),sp:rnd(18,30)*(k==='speedboat'?1.7:k==='sailboat'?.8:1)}}];}
  return null;}
function spawnBoats(){const G=CITYGEO;if(!G)return;BOAT_N=0;let open=0;for(let j=6;j<MN-6;j+=3)for(let i=6;i<MN-6;i+=3)if(MASK[j*MN+i]===0)open++;
  let rl=0;for(let i=0;i<G.rivers.length;i++)if(G.rivers[i].w>=50){const R=riverInfo(i);rl+=R._c[R._c.length-1];}
  const nR=Math.round(rl/520),nO=Math.min(10,Math.round(open*9*MR*MR/380000));
  for(let n=0;n<nR;n++){const b=newBoat('river');if(b){const o=mk(...b);o.yaw=0;sail(o,0);BOAT_N++;}}
  for(let n=0;n<nO;n++){const b=newBoat('open');if(b){const o=mk(...b);sail(o,0);BOAT_N++;}}}
let boatT=0;function boatRespawn(dt){boatT-=dt;if(boatT>0||!BOAT_N)return;boatT=6;let n=0;for(const o of objs)if(BOAT_K.has(o.k)&&!o.gone&&!o.eaten)n++;if(n>=BOAT_N)return;
  for(let t=0;t<6;t++){const b=newBoat(Math.random()<.5?'river':'open');if(!b)continue;if(holes.some(h=>Math.hypot(h.x-b[1],h.y-b[2])<h.r+420))continue;const o=spawnObj(...b);if(o){sail(o,0);setInst(o);}return;}}


/* ================= Rosehill Cemetery (north side): Gothic limestone gate, winding lanes, headstones, mausoleums, monuments, iron fence ================= */
const GRAN='#8e9295',GRAN_D='#45484b',GRAN_P='#9a7c74',MARB='#e4e0d8',LIME='#c9bf9f',BRONZE='#4d5a45';
function engr(p,F,ox,y,w,n,c){for(let i=0;i<n;i++)fPl(p,F,ox,y-i*.75,.02,w*(i?.7:1),.22,c);}
function halfDisc(r){const s=new THREE.Shape();s.moveTo(r,0);s.absarc(0,0,r,0,Math.PI,false);s.closePath();return s;}
function archTop(p,r,d,c,x,y,z,rx=0,ry=0,rz=0){const g=new THREE.ExtrudeGeometry(halfDisc(r),{depth:d,bevelEnabled:false,curveSegments:14});g.translate(0,0,-d/2);p.add(g,c,x,y,z,rx,ry,rz);}
function archFlat(p,r,c,x,y,z){p.add(new THREE.ShapeGeometry(halfDisc(r),14),c,x,y,z);}
function figure(p,c,x,y,z,s=1,wings=false){p.add(new THREE.CylinderGeometry(.55*s,1.35*s,5.6*s,10),c,x,y+2.8*s,z);p.add(new THREE.CylinderGeometry(.55*s,.7*s,1.6*s,10),c,x,y+6.2*s,z);
  p.ball(.62*s,c,x,y+7.5*s,z,2);for(const e of[-1,1])limb(p,[x+e*.6*s,y+6.6*s,z],[x+e*.5*s,y+4.6*s,z+.9*s],.22*s,.18*s,c,5);
  if(wings)for(const e of[-1,1])p.add(new THREE.SphereGeometry(1,10,8).scale(.35*s,2.6*s,1.3*s),c,x+e*1.25*s,y+6.4*s,z-.8*s,.25,0,e*.35);}
Object.assign(BUILD,{
  grave(p,v){const g0=p.g0;p.g0=.25;const F={x:0,z:.7,r:0};
    if(v===0){p.box(7,1.2,3.4,GRAN_D);p.box(5.6,5.2,1.3,GRAN,0,1.2);archTop(p,2.8,1.3,GRAN,0,6.4,0);fPl(p,F,0,5,.0,4,3.2,shade(GRAN,-.1));engr(p,F,0,5.6,3,3,GRAN_D);}
    else if(v===1){p.box(5.4,1,3.4,shade(MARB,-.1));p.box(3.4,1.4,2.2,MARB,0,1);p.box(1.1,9.2,1,MARB,0,2.4);p.box(5,1.1,1,MARB,0,8);}
    else if(v===2){p.box(4.6,1,4.6,GRAN_D);p.box(3.4,1.6,3.4,GRAN,0,1);p.add(new THREE.CylinderGeometry(.95,1.45,8.6,4).rotateY(Math.PI/4),GRAN,0,7,0);p.add(new THREE.ConeGeometry(1.32,1.6,4).rotateY(Math.PI/4),GRAN,0,12.1,0);fPl(p,{x:0,z:1.71,r:0},0,1.8,.0,2.2,.9,GRAN_D);}
    else if(v===3){p.box(8,1,4,shade(GRAN_D,.1));const g2=p.g0;p.g0=.7;p.box(6.6,4.6,1.5,GRAN_D,0,1);p.box(6.2,.5,1.2,GRAN_D,0,5.6);p.g0=g2;
      fPl(p,{x:0,z:.76,r:0},0,3.6,.0,5,2.2,shade(GRAN_D,.25));p.box(1.6,1.2,1.2,'#5a5d60',2.2,1,1.9);for(let i=0;i<5;i++)p.ball(.5,['#d23b4f','#f07aa0','#ffffff','#d23b4f','#f0c040'][i],2.2+(i-2)*.35,2.6+(i%2)*.4,1.9,1);p.ball(.8,'#4f7a3a',2.2,2.1,1.6,1,1.3,.7,1);}
    else if(v===4){p.box(5,1,5,shade(MARB,-.15));p.box(3.6,4.2,3.6,shade(MARB,-.05),0,1);p.box(4.2,.6,4.2,MARB,0,5.2);figure(p,'#dcd8cf',0,5.8,0,.95,true);}
    else{p.add(new THREE.BoxGeometry(4.6,5.8,.8),'#a9a392',0,3.2,0,-.08,0,.1);archTop(p,2.3,.8,'#a9a392',.29,6.08,-.24,-.08,0,.1);
      p.add(new THREE.PlaneGeometry(2.2,1.4),'#7d8a5a',-.6,2.4,.45,-.08,0,.1);p.add(new THREE.PlaneGeometry(1.4,1),'#8e9a62',1.1,4.6,.43,-.08,0,.1);}
    p.g0=g0;},
  /* family mausoleums: v0 Greek temple, v1 Egyptian revival, v2 Gothic chapel */
  mausoleum(p,v){const g0=p.g0;p.g0=.2;const st=[ '#b3aea4','#c9bfa2','#a8a49d'][v];
    p.box(24,1,30,shade(st,-.18));p.box(22,1,28,shade(st,-.1),0,1);p.box(20,1,26,shade(st,-.05),0,2);
    if(v===0){gBox(p,16,12,18,st,0,3,-3,0,.1);for(const x of[-6,-2,2,6]){p.cyl(.95,1.05,11,12,st,x,3,9.6);p.box(2.4,.6,2.4,shade(st,.06),x,14,9.6);}
      p.box(18,2,24,shade(st,.04),0,14.6,-.5);p.add(prismGeo(18.6,4.2,24.6),shade(st,-.06),0,16.6,-.5);
      const F={x:0,z:6,r:0};fBox(p,F,0,6.8,.1,5.6,7.6,.4,shade(st,-.15));fPl(p,F,-1.25,6.4,.32,2.4,6.6,BRONZE);fPl(p,F,1.25,6.4,.32,2.4,6.6,BRONZE);fPl(p,F,0,11.6,.06,9,1,shade(st,-.25));
      for(const x of[-9,9]){p.cyl(.8,.5,1.6,10,shade(st,-.1),x,3,11.6);p.ball(1.1,shade(st,-.1),x,5.2,11.6,1,1,.8,1);}}
    else if(v===1){p.add(new THREE.CylinderGeometry(9.6,11.2,13,4,1).rotateY(Math.PI/4).scale(1,1,1.15),st,0,9.5,-1);p.box(17,1.6,21,shade(st,.05),0,16,-1);p.box(18,.8,22,shade(st,-.1),0,17.6,-1);
      const F={x:0,z:10.4,r:0};fBox(p,F,0,7.6,-.2,6,9.2,.6,shade(st,-.12));fPl(p,F,0,7.2,.12,4.2,8.4,BRONZE);
      fPl(p,F,0,13.4,.12,2.4,2.4,'#d9b24a');for(const e of[-1,1])fPl(p,F,e*3.2,13.4,.11,4,1,'#b8963a');
      for(const e of[-1,1]){p.box(2.6,6,3,shade(st,-.05),e*7.5,3,12);p.box(3,.6,3.4,shade(st,.05),e*7.5,9,12);}}
    else{gBox(p,15,13,20,'#a8a49d',0,3,-2,0,.1);p.add(prismGeo(16,9,21),'#4f555b',0,16,-2);p.add(prismGeo(15.4,7.6,1),'#a8a49d',0,16,8.3);
      const F={x:0,z:8,r:0};fBox(p,F,0,7.2,.1,5.4,8.4,.4,shade(st,-.2));fPl(p,F,0,6.8,.32,4,7.6,BRONZE);
      p.add(new THREE.CircleGeometry(1.8,14),'#7a3a5a',0,19.2,8.85);p.add(new THREE.TorusGeometry(1.9,.25,4,16),shade(st,-.1),0,19.2,8.85);
      for(const x of[-7.6,7.6])for(const z of[-11.6,7.6]){p.box(1.6,14,1.6,shade(st,-.04),x,3,z);p.add(new THREE.ConeGeometry(1.1,4,4).rotateY(Math.PI/4),shade(st,-.04),x,19,z);}
      p.box(.5,4,.5,'#7d7a74',0,25,8.3);p.box(2.4,.5,.5,'#7d7a74',0,27,8.3);}
    p.g0=g0;},
  /* grand monuments: v0 tall granite obelisk, v1 column with statue */
  monument(p,v){const g0=p.g0;p.g0=.3;p.box(16,1.4,16,GRAN_D);p.box(12,1.4,12,shade(GRAN,-.1),0,1.4);p.box(8.4,5.6,8.4,GRAN,0,2.8);
    for(const r of[0,Math.PI/2,Math.PI,-Math.PI/2])engr(p,{x:Math.sin(r)*4.21,z:Math.cos(r)*4.21,r},0,6.8,5,3,GRAN_D);p.box(9.4,.8,9.4,shade(GRAN,.05),0,8.4);
    if(!v){p.add(new THREE.CylinderGeometry(2.2,3.4,34,4).rotateY(Math.PI/4),shade(GRAN,.06),0,26.2,0);p.add(new THREE.ConeGeometry(3.1,4,4).rotateY(Math.PI/4),shade(GRAN,.06),0,45.2,0);}
    else{p.cyl(2.4,2.4,1,16,MARB,0,9.2);p.cyl(1.9,2.2,22,16,MARB,0,10.2);p.box(5.4,1.4,5.4,MARB,0,32.2);figure(p,'#d9d5cc',0,33.6,0,1.5,false);}
    p.g0=g0;},
  /* Rosehill-style castellated Gothic gate: central tower with arched carriageway, flanking wings, corner turrets */
  cemgate(p){const g0=p.g0;p.g0=.15;const L=LIME,Ld=shade(LIME,-.15);
    gBox(p,20,40,18,L,0,0,0,0,.14);p.box(21,1.2,19,Ld,0,40);
    for(let i=0;i<5;i++)for(const z of[-9,9])p.box(2.4,2.6,1.2,L,-8+i*4,41.2,z);for(let i=0;i<4;i++)for(const x of[-10,10])p.box(1.2,2.6,2.4,L,x,41.2,-6+i*4);
    for(const x of[-10,10])for(const z of[-9,9]){p.cyl(1.6,1.6,48,8,L,x,0,z);p.add(new THREE.ConeGeometry(2,7,8),Ld,x,51,z);}
    p.add(new THREE.ConeGeometry(5,16,4).rotateY(Math.PI/4),'#5a5f63',0,49.6,0);p.box(.6,4,.6,'#3a3d40',0,57.6,0);
    const F={x:0,z:9,r:0};fPl(p,F,0,10.5,.02,10,21,'#16181a');archFlat(p,5,'#16181a',0,21,9.03);
    p.add(new THREE.TorusGeometry(5.6,.7,6,16,Math.PI),Ld,0,21,9.3);for(const e of[-1,1])fBox(p,F,e*5.6,10.5,.3,1.4,21,.8,Ld);
    for(let i=0;i<7;i++)p.box(.3,18,.3,'#202325',-4.2+i*1.4,0,8.7);p.box(9.6,.4,.4,'#202325',0,9,8.7);
    for(const y of[28,34])fPl(p,F,0,y,.03,2.2,4.4,BGLASS);fPl(p,F,0,36.4,.03,4,1.2,'#d8cfae');
    for(const e of[-1,1]){gBox(p,24,22,14,L,e*22,0,-1,0,.14);p.box(25,1,15,Ld,e*22,22,-1);
      for(let i=0;i<6;i++)p.box(2.2,2.2,1,L,e*(11.5+i*4),23,6);
      for(const x of[16,22,28])fPl(p,{x:e*x,z:6,r:0},0,10,.02,2.4,7,BGLASS);
      p.cyl(2.6,2.6,30,8,L,e*34,0,5);p.add(new THREE.ConeGeometry(3.2,9,8),Ld,e*34,34,5);}
    p.g0=g0;},
  /* wrought-iron fence with stone piers */
  cfence(p){const g0=p.g0;p.g0=.3;const ir='#1f2224';p.box(40,.5,.5,ir,0,1.4,0);p.box(40,.5,.5,ir,0,7.4,0);
    for(let i=0;i<24;i++){const x=-18.8+i*1.64;p.box(.3,8.4,.3,ir,x,.6,0);p.add(new THREE.ConeGeometry(.42,1.2,4),ir,x,9.6,0);}
    p.box(2.6,10.4,2.6,LIME,-19.6,0,0);p.box(3.2,.8,3.2,shade(LIME,-.12),-19.6,10.4,0);p.g0=g0;},
});
Object.assign(VARIANTS,{grave:6,mausoleum:3,monument:2});

function fillCemetery(G){const C=G.cemetery;if(!C)return;
  const inC=(x,y,m=0)=>inShape(x,y,C)&&maskAt(x,y)===5&&(!m||[[m,0],[-m,0],[0,m],[0,-m]].every(([a,b])=>inShape(x+a,y+b,C)&&maskAt(x+a,y+b)===5));
  // bounding box + entrance on the city-side (diagonal) edge
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const[x,y]of C){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  const diag=x=>-40+(x+40)*(560/2211);
  // lanes: a long meander + three loops + entrance drive
  const lanes=[],seg=[];
  const mean=[];for(let x=140;x<=1840;x+=40){const y=Math.max(60,(diag(x)+40)*.5-25+28*Math.sin(x/160));mean.push([x,y]);}
  const loops=[[1520,200,150,95,.2],[1080,140,115,58,.15],[700,80,70,32,.1]].map(([x,y,a,b,r])=>ell(x,y,a,b,r,32).concat([ell(x,y,a,b,r,32)[0]]));
  const gx=1560,gy=diag(1560)-26,ent=crv([[gx,gy],[gx-10,gy-60],[gx-30,gy-110],[1520,105]],5);
  for(const l of[mean,...loops,ent]){const out=[];for(const q of l){if(inC(q[0],q[1])){out.push(q);}else if(out.length>1){lanes.push(out.slice());out.length=0;}else out.length=0;}if(out.length>1)lanes.push(out);}
  G.cemLanes=lanes;for(const l of lanes)for(let i=0;i<l.length-1;i++)seg.push([l[i][0],l[i][1],l[i+1][0],l[i+1][1]]);
  const laneD=(x,y)=>{let b=1e9;for(const s of seg){const q=projSeg(x,y,s[0],s[1],s[2],s[3]);if(q.d<b)b=q.d;}return b;};
  const put=(k,x,y,yaw,v,pad=2)=>{const t=T[k],w=t.w+pad,d=t.d+pad;if(!occFree(x,y,w,d,yaw))return null;occMark(x,y,w,d,yaw);return mk(k,x,y,{yaw,v});};
  // gate faces the city across the diagonal edge
  const nx=-560,ny=2211,nl=Math.hypot(nx,ny),gyaw=Math.atan2(nx/nl,ny/nl);put('cemgate',gx,gy+4,gyaw,0,0);
  // iron fence along the city-side edge
  const ex=2211/Math.hypot(2211,560),ey=560/Math.hypot(2211,560);
  for(let s=90;s<1900;s+=40){const x=-40+ex*s,y=-40+ey*s,fx=x-nx/nl*8,fy=y-ny/nl*8;if(Math.abs(fx-gx)<48&&Math.abs(fy-gy)<30)continue;if(maskAt(fx,fy)!==5)continue;put('cfence',fx,fy,Math.atan2(-ey,ex),0,-2);}
  // monuments on loop centres and along the meander; mausoleums facing the lanes
  for(const[x,y,v]of[[1520,200,0],[1080,140,1],[700,80,0]])if(inC(x,y,20))put('monument',x,y,0,v);
  let nm=0;for(let t=0;t<400&&nm<14;t++){const l=pick(lanes),i=(Math.random()*(l.length-1))|0,a=l[i],b=l[i+1],tx=b[0]-a[0],ty=b[1]-a[1],tl=Math.hypot(tx,ty)||1,s=Math.random()<.5?1:-1;
    const nx2=-ty/tl*s,ny2=tx/tl*s,x=a[0]+nx2*28,y=a[1]+ny2*28;if(!inC(x,y,22)||laneD(x,y)<20)continue;if(put('mausoleum',x,y,Math.atan2(-nx2,-ny2),nm%3))nm++;}
  for(let t=0;t<200;t++){const x=rnd(x0+300,x1),y=rnd(60,y1);if(!inC(x,y,12)||laneD(x,y)<30)continue;if(Math.random()<.4)put('monument',x,y,rnd(0,TAU),t%2);if(t>40)break;}
  // old trees: oaks in clumps and as lane avenues, a few pines
  for(let t=0;t<900;t++){const x=rnd(x0,x1),y=rnd(50,y1),ld=laneD(x,y);if(!inC(x,y,14)||ld<12)continue;if(ld>40&&Math.random()<.65)continue;put('tree',x,y,rnd(0,TAU),Math.random()<.78?(Math.random()<.5?0:1):2+((Math.random()*2)|0),0);}
  for(const l of lanes)for(let i=0;i<l.length;i+=6){const a=l[i],b=l[Math.min(l.length-1,i+1)],tx=b[0]-a[0],ty=b[1]-a[1],tl=Math.hypot(tx,ty)||1;if(Math.random()<.35){const x=a[0]-ty/tl*12,y=a[1]+tx/tl*12;if(inC(x,y))put('bench',x,y,Math.atan2(ty/tl,-tx/tl),0,0);}}
  // headstones in sections, facing south toward the visitor, with lawn gaps between plots
  let ng=0;for(let y=56;y<y1;y+=21)for(let x=x0+40;x<x1;x+=15){const jx=x+rnd(-1.5,1.5)+((y/21|0)%2)*7,jy=y+rnd(-1.5,1.5);
    if(!inC(jx,jy,8)||laneD(jx,jy)<13)continue;const n=Math.sin(jx*.011+1.3)*Math.cos(jy*.017)+Math.sin(jx*.023-jy*.009)*.5;if(n<-.35||Math.random()<.12)continue;
    const v=wpick([[0,30],[1,14],[2,9],[3,20],[4,5],[5,22]]);if(put('grave',jx,jy,rnd(-.06,.06),v,1))ng++;}
  G.cemCount=ng;}


/* ================= condo complexes and parking garages, rebuilt ================= */
const CONC='#bcb8af',CONC_D='#8f8b83',RAIL_GL='#a9c7cf';GLASSY.add(RAIL_GL);
/* retail/lobby podium with a landscaped amenity deck on top */
function podium(p,W,D,H,st,acc){gBox(p,W,H,D,st,0,0,0,0,.12);
  FACES4(0).forEach((F0,fi)=>{const L=fi%2?D:W,F={x:F0.x+(fi===1?W/2:fi===3?-W/2:0),z:F0.z+(fi===0?D/2:fi===2?-D/2:0),r:F0.r};
    fPl(p,F,0,6.5,.05,L-14,9,BGLASS2);for(let i=0;i<=Math.floor((L-14)/12);i++)fPl(p,F,-(L-14)/2+i*12,6.5,.08,.5,9,'#2a2f34');
    fBox(p,F,0,12,.4,L-10,1.4,1,'#2a2f34');fPl(p,F,0,15.6,.05,L-14,3,shade(st,-.12));});
  const E={x:0,z:D/2,r:0};fBox(p,E,0,11.4,4,30,.8,8,acc);fPl(p,E,0,13.4,.12,16,1.6,'#f4f2ec');
  for(const x of[-W/2+14,W/2-14])for(const z of[D/2+3])p.box(5,2.2,3,'#5a5d60',x,0,z);
  p.box(W-4,.4,D-4,'#c9c1b3',0,H);p.box(W,2.2,1,shade(st,-.1),0,H,D/2-.5);p.box(W,2.2,1,shade(st,-.1),0,H,-D/2+.5);p.box(1,2.2,D,shade(st,-.1),W/2-.5,H,0);p.box(1,2.2,D,shade(st,-.1),-W/2+.5,H,0);}
function amenity(p,x,z,w,d,H){p.box(w,.3,d*.45,'#3f86c4',x,H+.4,z);p.box(w+3,.5,d*.45+3,'#e8e4dc',x,H+.2,z);
  for(let i=0;i<5;i++)p.box(2,.8,5,'#f4f2ec',x-w/2+3+i*(w-6)/4,H+.6,z+d*.3);
  for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]]){p.box(5,2.4,5,'#6b6e70',x+a*(w/2+4),H+.4,z+b*(d*.32));p.ball(3,'#4f8a3e',x+a*(w/2+4),H+5,z+b*(d*.32),1,1,.9,1);}
  p.add(new THREE.PlaneGeometry(w+10,d*.3).rotateX(-Math.PI/2),'#6f9a4f',x,H+.55,z-d*.3);}
/* glass condo tower with wrap-around balconies */
function balTower(p,x,z,s,H,fl,gl,sl){p.box(s-6,H,s-6,shade(gl,-.25),x,20,z);
  for(const F of FACES4((s-6)/2).map(f=>({x:f.x+x,z:f.z+z,r:f.r}))){fPl(p,F,0,20+H/2,.05,s-6,H,gl);for(let i=1;i<6;i++)fPl(p,F,-(s-6)/2+i*(s-6)/6,20+H/2,.07,.35,H,'#d6dadd');}
  for(let y=20+fl;y<20+H-2;y+=fl){p.box(s,1.1,s,sl,x,y,z);for(const F of FACES4(s/2).map(f=>({x:f.x+x,z:f.z+z,r:f.r})))fPl(p,F,0,y+2.6,.0,s,3,RAIL_GL);}
  p.box(s-14,10,s-14,sl,x,20+H,z);p.box(s-18,1,s-18,'#9aa0a6',x,30+H,z);p.cyl(.3,.3,10,4,'#c9cdd1',x+s/4,30+H,z);}
/* undulating-balcony tower (Aqua-inspired): each floor slab has a wavy outline */
function wavyTower(p,x,z,s,H,fl,gl){p.box(s-8,H,s-8,gl,x,20,z);for(const F of FACES4((s-8)/2).map(f=>({x:f.x+x,z:f.z+z,r:f.r})))for(let i=1;i<7;i++)fPl(p,F,-(s-8)/2+i*(s-8)/7,20+H/2,.06,.3,H,'#cfe0e4');
  let n=0;for(let y=20+fl;y<20+H-2;y+=fl,n++){const sh=new THREE.Shape(),N=72;for(let i=0;i<=N;i++){const t=i/N,per=4*(s-8);let u=t*per,px,pz;const hs=(s-8)/2;
      if(u<s-8){px=-hs+u;pz=hs;}else if(u<2*(s-8)){px=hs;pz=hs-(u-(s-8));}else if(u<3*(s-8)){px=hs-(u-2*(s-8));pz=-hs;}else{px=-hs;pz=-hs+(u-3*(s-8));}
      const off=2.6+2.4*Math.sin(t*Math.PI*2*3+n*.55)+1.2*Math.sin(t*Math.PI*2*7-n*.3),l=Math.hypot(px,pz)||1;const ox=px+px/l*off,oz=pz+pz/l*off;i?sh.lineTo(ox,oz):sh.moveTo(ox,oz);}
    const g=new THREE.ExtrudeGeometry(sh,{depth:.9,bevelEnabled:false,curveSegments:1});g.rotateX(Math.PI/2);p.add(g,'#f4f3ef',x,y+.9,z);}
  p.box(s-14,8,s-14,'#e8e6e0',x,20+H,z);}
/* brick U-shaped mid-rise with punched windows, Juliet balconies, cornice */
function brickWing(p,x,z,w,d,H,br){gBox(p,w,H,d,br,x,20,z,0,.08);p.box(w+1,5,d+1,'#d9d0bd',x,20,z);
  for(const F of FACES4(0).map((f,fi)=>({x:x+(fi===1?w/2:fi===3?-w/2:0),z:z+(fi===0?d/2:fi===2?-d/2:0),r:f.r,L:fi%2?d:w}))){const nx=Math.floor((F.L-8)/9);
    for(let y=27;y<20+H-8;y+=10)for(let i=0;i<nx;i++){const ox=-(nx-1)/2*9+i*9;fPl(p,F,ox,y+3,.05,4.4,6,BGLASS);fPl(p,F,ox,y-.2,.08,5.4,.6,'#d9d0bd');if((i+((y/10)|0))%3===0)fBox(p,F,ox,y+1,.7,5.6,.25,.25,'#2a2d30');}}
  p.box(w+3,2.4,d+3,'#d9d0bd',x,20+H-2.4,z);p.box(w-4,.5,d-4,'#55585b',x,20+H,z);}

Object.assign(BUILD,{
  condo(p,v){const g0=p.g0;p.g0=.3;
    if(v===0){podium(p,210,190,20,'#c9c4b8','#1f4f6a');balTower(p,-55,-40,58,170,10,'#4e7488','#f2f0ea');balTower(p,58,-48,56,130,10,'#5a7f8c','#f2f0ea');balTower(p,10,52,52,100,10,'#47697d','#f2f0ea');amenity(p,-45,55,36,60,20);}
    else if(v===1){podium(p,210,190,20,'#d5d0c4','#7a2c2c');wavyTower(p,-38,-30,70,190,8,'#6f9aa3');balTower(p,62,40,50,90,10,'#567a86','#efede6');amenity(p,30,-55,40,50,20);}
    else{podium(p,210,190,20,'#c9bba3','#2f4f3a');const br='#a7563f';brickWing(p,-70,-10,48,150,100,br);brickWing(p,70,-10,48,150,100,br);brickWing(p,0,-62,92,46,100,br);amenity(p,0,40,56,60,20);}
    p.g0=g0;},
  /* parking structure: open decks, precast spandrels, columns, ramp, lit ceilings, parked cars, roof stalls + light poles, stair/elevator tower */
  garage(p,v){const g0=p.g0;p.g0=.15;const st=v?'#b5b1a8':CONC,H=12.8,cars=['#f2f2f0','#1d1f22','#9aa0a6','#5f646a','#2a3f66','#8c1f22','#c9c4b8','#2f5e3e'];
    p.box(196,2,178,shade(st,-.3),0,0);p.box(190,10,172,'#2a2c2e',0,2);
    for(let f=0;f<5;f++){const y=f*H;if(f>0){p.box(200,1.6,182,st,0,y);}
      if(f<4){p.box(150,H-3.6,92,'#34373a',-6,y+1.6,0);p.box(198,.2,180,'#3a3c3e',0,y+H-1.8);for(let i=0;i<6;i++)for(let j=0;j<4;j++)p.box(10,.2,1.2,'#fff7d6',-80+i*32,y+H-2,-60+j*40);}
      if(f<4)for(const x of[-96,-48,0,48,96])for(const z of[-88,-30,30,88])p.box(2.4,H-1.6,4,shade(st,-.12),x,y+1.6,z);
      if(f>0||true){const yy=y+1.6;for(const F of FACES4(0).map((q,fi)=>({x:fi===1?100:fi===3?-100:0,z:fi===0?91:fi===2?-91:0,r:q.r,L:fi%2?182:200}))){
          if(v===0)fBox(p,F,0,yy+1.8,-.4,F.L,3.6,.8,shade(st,.05));else fBox(p,F,0,yy+1.8,-.4,F.L,3.6,.8,shade(st,.02));}}
      if(f<4)for(let i=0;i<22;i++){const r=hsh(f*7+i,3);if(r<.18)continue;const row=i<11?-1:1,x=-85+(i%11)*16.5,z=row*62,c=cars[(f*5+i*3)%cars.length];
        p.box(7,3,13.4,c,x,y+1.6,z);p.box(6.2,2.2,7,shade(c,-.2),x,y+4.6,z+row*.6);fPl(p,{x,z:z+row*6.71,r:row>0?0:Math.PI},0,y+5.6,.0,5.6,1.6,BGLASS);}}
    // roof deck: stall lines, light poles, a few cars
    const R=4*H+1.6;for(let i=0;i<12;i++)for(const z of[-62,62])p.add(new THREE.PlaneGeometry(.4,13).rotateX(-Math.PI/2),'#f2f2ee',-90+i*16.5,R+.05,z);
    for(const x of[-60,0,60]){p.cyl(.35,.35,14,6,'#7a7f84',x,R,0);p.box(4,.6,1.4,'#7a7f84',x,R+14,0);p.add(new THREE.PlaneGeometry(3.4,1).rotateX(Math.PI/2),'#fff6d0',x,R+13.65,0);}
    for(let i=0;i<9;i++){const r=hsh(i,11);if(r<.4)continue;const row=i%2?1:-1,x=-82+i*20,z=row*62,c=cars[i%cars.length];p.box(7,3,13.4,c,x,R,z);p.box(6.2,2.2,7,shade(c,-.2),x,R+3,z+row*.6);}
    // internal ramp visible through the openings
    for(let f=0;f<4;f++)p.add(new THREE.BoxGeometry(80,1.2,22),shade(st,-.05),20,f*H+H/2+1.6,0,0,0,(f%2?1:-1)*Math.atan2(H,80));
    // v1: coloured metal fin screen on the long faces
    if(v){for(const s of[-1,1])for(let i=0;i<40;i++)p.box(.6,4*H,2.4,['#c9643c','#d9b14a','#4f7fa8','#6f9a6a'][(i>>2)%4],-97.5+i*5,4,s*92);}
    // stair / elevator tower with glass and the P sign
    gBox(p,22,R+12,22,shade(st,-.06),88,0,-78,0,.1);p.box(18.4,R+6,.4,BGLASS2,88,4,-66.8);p.box(.4,R+6,18.4,BGLASS2,99.2,4,-78);
    p.box(14,14,1,'#1f5fb8',88,R-2,-66.4);p.add(new THREE.PlaneGeometry(6,9),'#ffffff',88,R+5,-65.85);p.add(new THREE.PlaneGeometry(3.4,4),'#1f5fb8',88.8,R+7.2,-65.83);
    // street entrance: ticket booth + barrier arm + sign
    p.box(30,2,8,'#2a2d30',-60,13.6,93);p.add(new THREE.PlaneGeometry(26,1.4),'#f2c12e',-60,14.6,97.05);
    p.box(5,7,5,'#d9dcdf',-74,2,96);p.box(4.6,2,.3,BGLASS,-74,5.4,98.6);p.box(16,.6,.6,'#d23b2f',-64,5.6,97);p.box(1.2,5,1.2,'#e3c23c',-72,2,97);
    p.g0=g0;},
});


/* ================= low-level (≤ level 4) items, rebuilt ================= */
function lathe(pts,seg=16){return new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r,y)),seg);}
function chain(p,a,b,c){limb(p,a,b,.12,.12,c,3);}
Object.assign(BUILD,{
  /* Japanese two-storey house: ceramic siding, tiled roof, entry canopy, balcony with laundry, AC units, block wall + gate */
  jhouse(p,v){const g0=p.g0;p.g0=.15;const w=['#efeae0','#e3dccd','#d9dfe2','#ece0c9'][v],rf=['#3b4148','#4a4a4b','#5a4636','#34474a'][v],F={x:0,z:9,r:0};
    gBox(p,30,19.6,22,w,0,0,-4,0,.1);for(let i=1;i<10;i++)fPl(p,F,0,i*2,.01,29.8,.12,shade(w,-.12));for(const s of[-1,1])for(let i=1;i<10;i++)fPl(p,{x:s*15,z:-4,r:s*Math.PI/2},0,i*2,.01,21.8,.12,shade(w,-.12));
    p.box(30.6,.8,22.6,shade(w,-.2),0,9.8,-4);
    if(v%2===0){hip(p,36,28,7.5,rf,19.6,.2,0,-4);p.box(10,.6,1,shade(rf,-.2),0,27,-4);}else{p.add(prismGeo(28,7,35),rf,0,19.6,-4,0,Math.PI/2);p.box(35,.6,.8,shade(rf,-.2),0,26.4,-4);}
    p.box(34,.4,.4,'#7c8288',0,19.4,10.2);
    fBox(p,F,-8,4.5,.1,5.4,9,.3,'#6b4a33');fPl(p,F,-8,4.5,.27,4.6,8.4,'#7a573c');fPl(p,F,-6.6,5,.28,.6,2.8,'#c9a54a');p.box(9,.5,4.6,'#c7c2b8',-8,9.6,11.2);p.box(7,.8,3,'#bdb7ad',-8,0,10.4);
    for(const[x,y,ww,hh]of[[6,2.6,10,5.6],[-7,12.4,6,4.6],[7,12.4,9,6]]){fBox(p,F,x,y+hh/2,.1,ww+.6,hh+.6,.25,'#a9adb0');fPl(p,F,x,y+hh/2,.24,ww,hh,BGLASS);fPl(p,F,x,y+hh/2,.26,.25,hh,'#a9adb0');fBox(p,F,x,y+hh+.9,.4,ww+1,1.4,1,'#c9c4b8');}
    p.box(12,.5,4,'#a9adb0',7,10.6,11);fPl(p,{x:7,z:13,r:0},0,12.2,0,12,2.6,'#a9adb0');for(const x of[1.4,12.6])p.box(.25,3.2,4,'#a9adb0',x,10.8,11);
    p.box(.2,.2,10,'#c9cdd1',7,15.2,11.5);for(const[x,c]of[[3.6,'#f0f0ea'],[5.6,'#6fa0d0'],[8,'#e8b0b8'],[10.2,'#f2e6a0']])fPl(p,{x,z:11.5,r:Math.PI/2},0,13.7,0,2.2,3,c);
    for(const z of[-12,-2])p.box(2.8,2.4,4.6,'#e4e6e7',16,0,z);fPl(p,{x:17.42,z:-12,r:Math.PI/2},0,1.2,0,2,2,'#5a5e62');
    p.box(13,4,1.4,'#b9b4aa',-11.5,0,17.3);p.box(13,4,1.4,'#b9b4aa',11.5,0,17.3);p.box(13.4,.5,1.8,'#a39e94',-11.5,4,17.3);p.box(13.4,.5,1.8,'#a39e94',11.5,4,17.3);
    for(const s of[-1,1])p.box(1.4,4,7,'#b9b4aa',s*18.3,0,13.8);p.box(9,3.4,.3,'#3a3d40',0,0,17.4);
    p.box(2.4,2.4,2.4,'#7a5a3e',3.4,0,15);p.ball(1.8,'#4f8a3e',3.4,3.4,15,1);p.g0=g0;},
  /* Japanese drink vending machine: lit can display, glowing buttons, coin/note panel, pickup slot */
  vending(p,v){const c=['#c8262c','#1f5fb0','#eceeed'][v],g0=p.g0;p.g0=.45;gBox(p,12,23.4,9.6,c,0,0,0,0,.08);p.box(12.3,.6,9.9,shade(c,-.25),0,23.4,0);
    const F={x:0,z:4.8,r:0};fBox(p,F,-1,15.4,.15,9.2,11.4,.3,'#202326');fPl(p,F,-1,15.4,.32,8.6,10.8,'#f6f4ee');
    const cc=['#d8262c','#f0c040','#2c6fb8','#f4f4f0','#2f8a52','#e07a2a','#7a3a8a','#1d1f22'];
    for(let r=0;r<3;r++)for(let i=0;i<7;i++){const x=-4.6+i*1.2,y=11+r*3.5;p.add(new THREE.CylinderGeometry(.44,.44,1.9,8),cc[(r*3+i)%8],x,y+1,5.05);p.add(new THREE.PlaneGeometry(.9,.32),'#2e6fd8',x,y-.55,5.12);}
    fPl(p,F,-1,9.3,.34,8.6,.4,'#eceae0');fBox(p,F,4.6,13,.2,2,7,.3,'#2a2d30');for(let i=0;i<3;i++)fPl(p,F,4.6,11+i*2,.37,1,.5,['#7cf09a','#ffd34a','#e8e8e2'][i]);
    fBox(p,F,-1,3.4,.15,8.6,3.2,.5,'#16181a');fPl(p,F,-1,3.4,.42,6.6,1.4,'#3a3d40');fPl(p,F,0,7.2,.34,9.6,.25,shade(c,.2));
    for(const s of[-1,1])fPl(p,{x:s*6.02,z:0,r:s*Math.PI/2},0,12,0,7.6,4,shade(c,.18));p.g0=g0;},
  /* planted road median: granite curb, rounded noses, mulch, shrubs and flowers */
  median(p){const g0=p.g0;p.g0=.1;p.box(50,2.2,10,'#b9b5ab');for(const s of[-1,1])p.cyl(5,5,2.2,16,'#b9b5ab',s*25,0,0);
    p.box(49,.3,8.4,'#5b4232',0,2.2);for(const s of[-1,1])p.cyl(4.2,4.2,.3,14,'#5b4232',s*25,2.2,0);
    for(let i=0;i<9;i++){const x=-24+i*6,r=1.5+((i*7)%3)*.35;p.ball(r,i%3?'#3f6f33':'#5a8a3e',x,2.4+r*.7,(i%2?1.5:-1.5),1,1.1,.85,1);}
    for(let i=0;i<14;i++)p.ball(.45,['#d23b4f','#f0c040','#ffffff','#c45cff'][i%4],-22+i*3.4,3.2,(i%2?-2.6:2.6),0);
    for(const s of[-1,1]){p.box(.3,5,.3,'#9aa0a5',s*27.4,2.2,0);p.add(new THREE.CircleGeometry(1.4,16),'#f2f2ee',s*27.4,7.6,.2);p.add(new THREE.CircleGeometry(1.1,16),'#1f5fb8',s*27.4,7.6,.22);}p.g0=g0;},
  /* traffic cone with reflective collars */
  cone(p){const g0=p.g0;p.g0=.35;p.box(9,1,9,'#1d1f22');p.box(7.6,.4,7.6,'#2a2c2f',0,1);
    p.add(lathe([[3.4,0],[3.3,.5],[.75,11.4],[.55,11.6],[0,11.6]],16),'#f2611d',0,1.2,0);
    for(const[y,r0,r1]of[[4.6,2.5,2.2],[7.8,1.75,1.45]])p.add(new THREE.CylinderGeometry(r1+.04,r0+.04,1.6,16,1,true),'#f4f4f0',0,1.2+y,0);p.g0=g0;},
  /* stop sign on a square telespar post with two street-name blades */
  sign(p){const g0=p.g0;p.g0=.35;p.box(.9,30,.9,'#a9aeb3');for(let i=0;i<12;i++)p.box(.92,.3,.3,'#7a7f84',0,2+i*2.4,.35);
    const oct=new THREE.CircleGeometry(4.6,8).rotateZ(Math.PI/8);p.add(oct,'#f4f2ee',0,23.4,.55);p.add(new THREE.CircleGeometry(4.15,8).rotateZ(Math.PI/8),'#c41e2a',0,23.4,.57);
    for(let i=0;i<4;i++)p.add(new THREE.PlaneGeometry(1.1,2.2),'#f4f2ee',-1.95+i*1.3,23.4,.59);p.add(new THREE.CircleGeometry(4.6,8).rotateZ(Math.PI/8).rotateY(Math.PI),'#9aa0a5',0,23.4,.53);
    p.box(12,1.8,.2,'#1d6b3d',0,28.7,0);p.box(.2,1.8,12,'#1d6b3d',0,30.6,0);for(const s of[-1,1]){p.add(new THREE.PlaneGeometry(9,.7),'#f2f2ee',0,29.6,s*.11,0,s<0?Math.PI:0,0);p.add(new THREE.PlaneGeometry(9,.7),'#f2f2ee',s*.11,31.5,0,0,s*Math.PI/2,0);}
    p.box(1.2,.8,1.2,'#7a7f84',0,32);p.g0=g0;},
  /* rock pigeon: blue-grey, dark wing bars, iridescent neck (faces +x) */
  pigeon(p){const g0=p.g0;p.g0=.25;p.add(new THREE.SphereGeometry(2.6,12,9).scale(1.45,.95,1),'#8d97a4',0,4.4,0);
    p.add(new THREE.SphereGeometry(1.6,10,8).scale(1,1.05,1),'#4f8a6e',2.7,5.9,0);p.add(new THREE.SphereGeometry(1.3,10,8),'#7a5a8a',3.1,6.5,0,0,0,.4);
    p.ball(1.35,'#6f7a88',3.9,7.6,0,2);p.add(new THREE.ConeGeometry(.35,1.3,6).rotateZ(-Math.PI/2),'#2a2a2c',5.6,7.4,0);p.ball(.3,'#f2f0ea',5.1,7.8,0,1);
    for(const z of[-1,1]){p.ball(.32,'#e0731a',4.5,8,z*.95,1);p.ball(.16,'#111',4.62,8,z*1.15,0);
      p.add(new THREE.SphereGeometry(1.5,10,6).scale(2.2,.5,.9),'#a3adb9',-.6,5.2,z*1.6,0,0,-.12);for(const x of[-1.6,.2])p.box(1.6,.32,.5,'#2e3238',x,5.5,z*2.35);
      limb(p,[.6,2.2,z*.7],[.9,0,z*.8],.22,.2,'#d07a86',4);p.box(1.4,.2,.6,'#d07a86',1.3,0,z*.8);}
    p.add(new THREE.BoxGeometry(3.6,.5,2.6),'#6f7a88',-4.6,4.8,0,0,0,.25);p.box(1,.55,2.7,'#2e3238',-6.4,4.15,0);p.g0=g0;},
  /* mallard: v0 drake (green head, white collar, chestnut breast), v1 hen (mottled brown) — faces +x */
  duck(p,v){const g0=p.g0;p.g0=.3;const d=!v,body=d?'#b9b7ae':'#8a6a4c',back=d?'#6e6a63':'#6e5038',head=d?'#1f5a3a':'#7a5a3e';
    p.add(new THREE.SphereGeometry(3.4,14,10).scale(1.6,.85,1.05),body,0,4.4,0);p.add(new THREE.SphereGeometry(3.1,12,8).scale(1.5,.5,.95),back,-.6,5.6,0);
    if(d){p.add(new THREE.SphereGeometry(2.4,12,8).scale(1,.9,.95),'#6b3a26',3.6,4.8,0);p.add(new THREE.TorusGeometry(1.15,.3,6,14).rotateY(Math.PI/2),'#f4f2ee',4.6,7.2,0,0,0,.3);}
    else for(let i=0;i<10;i++)p.ball(.45,'#4f3826',-3+i*.8,5.2+(i%3)*.5,(i%2?1:-1)*2.4,0);
    p.add(new THREE.SphereGeometry(1.3,12,8).scale(1.1,1.2,1),head,4.8,8.2,0);p.add(new THREE.SphereGeometry(1.6,12,8).scale(1.35,1.1,1),head,5.2,9.6,0);
    p.add(new THREE.SphereGeometry(.9,10,6).scale(1.8,.45,1),d?'#e3c43a':'#c98a3a',7.1,9.2,0);for(const z of[-1,1]){p.ball(.28,'#111',6,10.1,z*1.25,0);p.add(new THREE.PlaneGeometry(1.8,.7),'#3a5fd0',.6,5.6,z*3.27,0,z<0?Math.PI:0,0);}
    p.add(new THREE.ConeGeometry(1.2,2.6,8).rotateZ(Math.PI/2+.35),d?'#2a2a2c':back,-5.7,5.6,0);if(d)p.add(new THREE.TorusGeometry(.5,.18,4,8,Math.PI*1.4),'#1d1f22',-5.8,7,0);
    for(const z of[-1,1]){limb(p,[.6,2,z*1.1],[.6,0,z*1.2],.25,.22,'#f08a2a',4);p.box(1.8,.2,1.2,'#f08a2a',1.1,0,z*1.2);}p.g0=g0;},
  /* USPS-style blue collection box: domed top, pull-down chute, legs */
  mailbox(p){const c='#2d4c8c',g0=p.g0;p.g0=.4;for(const x of[-3.4,3.4])for(const z of[-4.6,4.6])p.box(1.2,3,1.2,'#22262a',x,0,z);
    gBox(p,8.6,10,10.6,c,0,3,0,0,.08);p.add(new THREE.CylinderGeometry(4.3,4.3,10.6,16,1,false,0,Math.PI).rotateX(Math.PI/2).rotateZ(Math.PI/2),c,0,13,0);
    const F={x:0,z:5.3,r:0};fBox(p,F,0,13.4,.6,6,2.2,1.2,'#25427a');fPl(p,F,0,13.4,1.22,4.6,.5,'#151618');fBox(p,F,0,12.2,1,2.6,.5,.6,'#b9bec4');
    fPl(p,F,0,9,.02,5,2.2,'#f2f2ee');fPl(p,F,0,6.2,.02,6.6,.5,'#d23b3f');for(const s of[-1,1])fPl(p,{x:s*4.31,z:0,r:s*Math.PI/2},0,9,0,6,3,'#f2f2ee');p.g0=g0;},
  /* London Victorian house: brick, two-storey canted bay, stucco porch with fanlight, sash windows, slate roof with chimney pots, front wall + railings */
  victorian(p,v){const g0=p.g0;p.g0=.12;const b=['#a0503a','#8e3e2c','#b88a5e'][v],st='#ece7dc',sl='#555b61',F={x:0,z:15,r:0};
    gBox(p,36,32,34,b,0,0,-2,0,.12);p.add(prismGeo(37.4,14,35.6),sl,0,32,-2);p.box(37.6,1,35.8,st,0,31.4,-2);
    const B=bBay(p,-8,15,7.4,0,26,b,.1);bRing(p,-8,15,7.8,12.6,.9,st);bRing(p,-8,15,7.9,25.6,1.4,st);p.add(new THREE.CylinderGeometry(3,7.9,4.6,8,1).rotateY(Math.PI/8),sl,-8,29.3,15);
    B.forEach((Fb,i)=>{for(const y of[2.8,15.4])lWin(p,Fb,0,y,Fb.w-1.8,8,'#f4f2ec',st,v*9+i+y);});
    fBox(p,F,9,6.2,.2,6.6,12.4,.4,st);fPl(p,F,9,5.2,.42,4.4,9.8,['#1f2d4f','#7a1e22','#1d3b2a'][v]);p.add(new THREE.CircleGeometry(2.2,10,0,Math.PI),BGLASS,9,10.2,15.43);
    for(const e of[-1,1])p.cyl(.45,.5,10,8,st,9+e*3.4,0,17.6);p.box(8.4,1,4.4,st,9,10,17.4);p.box(8.8,.4,4.8,shade(st,-.1),9,11,17.4);p.box(7,1,4.2,'#bdb7ab',9,0,17.6);
    for(const y of[15.4,24])lWin(p,F,9,y,4.4,6.8,'#f4f2ec',st,v*7+y);lWin(p,{x:0,z:-19,r:Math.PI},-6,4,4,7,'#f4f2ec',st,v);
    for(const x of[-14,14]){p.box(4,9,3.4,b,x,38,-2);for(const z of[-.8,.8])p.cyl(.55,.65,2.2,8,'#b5573c',x+z*1.2,47,-2);}
    p.box(36,2.4,1.2,b,0,0,23.4);p.box(36.4,.5,1.6,st,0,2.4,23.4);for(let i=0;i<14;i++)p.box(.25,3.4,.25,'#1b1d20',-17+i*2.6,2.9,23.4);p.box(36,.3,.3,'#1b1d20',0,6.2,23.4);
    p.add(new THREE.PlaneGeometry(14,7).rotateX(-Math.PI/2),'#5f8a44',-8,.06,19.5);p.ball(1.8,'#4f7a3a',-14,1.6,21,1);p.ball(1.6,'#c45a7a',-2,1.4,21,1);p.g0=g0;},
  /* weathered wooden picnic table */
  picnic(p){const g0=p.g0;p.g0=.05;const wd='#9c7a5a',wd2='#8a6a4c';for(let i=0;i<5;i++)p.box(24,.8,2.2,i%2?wd:wd2,0,7.6,-4.6+i*2.3);
    for(const s of[-1,1]){for(let i=0;i<2;i++)p.box(24,.7,2,i?wd:wd2,0,4.4,s*(7.4+i*2.1));
      for(const x of[-9,9]){p.add(new THREE.BoxGeometry(1.1,9.2,1.1),wd2,x,3.9,s*3.6,s*.42,0,0);}}
    for(const x of[-9,9])p.box(1.1,1,19.4,wd2,x,3.6,0);p.box(16,.8,.9,wd2,0,5.2,0);p.g0=g0;},
  /* street food cart: stainless body, striped umbrella, big wheels, propane tank, condiments */
  cart(p,v){const g0=p.g0;p.g0=.55;const ss='#c9cdd1',u=v?['#2f6fb8','#f4f4f0']:['#d23b2f','#f2c12e'];
    for(const z of[-6.4,6.4]){p.add(new THREE.TorusGeometry(3.4,.55,6,18),'#1d1f22',-5,3.4,z);p.add(new THREE.CylinderGeometry(.6,.6,1.6,8).rotateX(Math.PI/2),ss,-5,3.4,z);}
    p.box(1,4,1,'#3a3d40',8,0,0);gBox(p,22,8,11.6,ss,0,3.6,0,0,.05);p.box(22.6,.6,12.2,'#e4e7ea',0,11.6,0);
    p.box(10,3,8,'#a9d0de',3,12.2,0);p.box(10.4,.3,8.4,ss,3,15.2,0);for(let i=0;i<4;i++)p.add(new THREE.CylinderGeometry(.3,.3,2.2,6).rotateZ(Math.PI/2),'#c46a4a',3,13+(i%2)*.8,-2.6+i*1.7);
    for(const[x,c]of[[-6,'#d23b2f'],[-4.6,'#f2c12e'],[-3.2,'#2f8a52']])p.cyl(.45,.45,2.4,8,c,x,12.2,3.6);
    p.cyl(1.7,1.7,5,10,'#e8e8e4',-9.2,3.6,3.6);p.ball(1.7,'#e8e8e4',-9.2,8.6,3.6,1);
    limb(p,[11,8,-4.6],[14.4,9,-4.6],.3,.3,ss,5);limb(p,[11,8,4.6],[14.4,9,4.6],.3,.3,ss,5);limb(p,[14.4,9,-4.6],[14.4,9,4.6],.35,.35,'#1d1f22',5);
    fPl(p,{x:0,z:5.82,r:0},0,7.6,0,18,2.6,shade(u[0],.0));p.cyl(.4,.4,20,6,ss,0,11.6);
    const umb=new THREE.ConeGeometry(14,4.6,12,1,true).toNonIndexed(),P=umb.attributes.position,C=new Float32Array(P.count*3);for(let i=0;i<P.count;i+=3){const a=Math.atan2(P.getZ(i)+P.getZ(i+1)+P.getZ(i+2),P.getX(i)+P.getX(i+1)+P.getX(i+2)),k=Math.floor((a+Math.PI)/(Math.PI*2)*12)%2,cc=new THREE.Color(u[k]);for(let j=0;j<3;j++){C[(i+j)*3]=cc.r;C[(i+j)*3+1]=cc.g;C[(i+j)*3+2]=cc.b;}}
    umb.setAttribute('color',new THREE.BufferAttribute(C,3));umb.setAttribute('aGloss',new THREE.BufferAttribute(new Float32Array(P.count),1));p.add(umb,null,0,31.6,0);p.ball(.6,ss,0,34,0,1);p.g0=g0;},
  /* monopole billboard: catwalk, gooseneck lights, framed made-up ad */
  billboard(p,v){const g0=p.g0;p.g0=.3;const st='#7c8288';p.cyl(1.6,2.2,30,10,st,0,0);p.box(4,1.4,4,st,0,0);p.box(36,1,3,st,0,29.4,0);
    for(const x of[-15,15])p.box(1,4,1,st,x,25.4,.8);p.box(42,.5,4,'#5d646b',0,28,2.4);p.box(42,.25,.25,'#5d646b',0,31,4.3);for(let i=0;i<8;i++)p.box(.2,3,.2,'#5d646b',-20+i*5.7,28,4.3);
    p.box(42,22,1.6,'#3a3d40',0,30.4,0);const ads=[['#d8262c','#f6f2e8','#f2c12e'],['#1f5fb8','#f4f4f0','#ffd23f'],['#2f8a52','#f4f4f0','#ffffff'],['#f2c12e','#1d1f22','#d8262c'],['#6a2c8a','#f4f4f0','#f08ab0'],['#ef7a1f','#ffffff','#1d1f22']][v];
    const F={x:0,z:.81,r:0};fPl(p,F,0,41.4,.01,40,20,ads[0]);fPl(p,F,-6,46,.02,24,3.2,ads[1]);fPl(p,F,-8,42,.02,20,1.6,ads[1]);fPl(p,F,-9,38.6,.02,16,1.2,shade(ads[1],-.1));
    p.add(new THREE.CircleGeometry(6,20),ads[2],12,40.8,.84);p.add(new THREE.CircleGeometry(4,20),shade(ads[0],-.25),12,40.8,.85);fPl(p,F,-12,33.4,.02,8,2,ads[2]);
    for(const x of[-14,0,14]){limb(p,[x,52.6,0],[x,55,4],.2,.2,st,4);p.box(3,.8,1.6,'#2a2d30',x,54.4,4.2);}
    fPl(p,{x:0,z:-.81,r:Math.PI},0,41.4,.01,40,20,'#5d646b');p.g0=g0;},
  /* London red telephone kiosk: domed roof, header panels, many-paned glazed doors */
  phone(p){const r='#c8102e',g0=p.g0;p.g0=.35;p.box(12.6,1.2,12.6,'#3a3d40');gBox(p,11,24,11,r,0,1.2,0,0,.05);
    for(const[x,z]of[[-5.2,-5.2],[5.2,-5.2],[-5.2,5.2],[5.2,5.2]])p.box(1.6,26,1.6,r,x,1.2,z);
    for(const F of FACES4(5.5)){for(let i=0;i<8;i++)for(let j=0;j<3;j++)fPl(p,F,-2.6+j*2.6,4.6+i*2.3,.04,2.2,1.9,'#d9e4e6');fPl(p,F,0,13.8,.03,7.8,18.6,r);
      for(let i=0;i<8;i++)for(let j=0;j<3;j++)fPl(p,F,-2.6+j*2.6,4.6+i*2.3,.05,2.2,1.9,BGLASS2);fBox(p,F,0,26.6,.3,9.4,2.2,.6,'#16181a');fPl(p,F,0,26.6,.62,7,.7,'#f2f2ee');}
    p.box(12.4,1.2,12.4,r,0,27.8);p.add(new THREE.SphereGeometry(7.6,16,8,0,Math.PI*2,0,Math.PI/2).scale(1,.35,1),r,0,29,0);
    for(const F of FACES4(6.2))p.add(new THREE.CircleGeometry(1.2,12,0,Math.PI),r,F.x,29,F.z,0,F.r,0);p.ball(.8,r,0,31.6,0,1);p.g0=g0;},
  /* playground slide: ladder, platform with guard rails, curved chute */
  slide(p,v){const c=['#e67e22','#2f9a5a'][v],m='#7e8a96',g0=p.g0;p.g0=.45;
    for(const x of[-15.6,-10.4])for(const z of[-3.4,3.4])p.cyl(.5,.5,13,8,m,x,0,z);p.box(6.4,.8,8,c,-13,12.4,0);
    for(const z of[-3.4,3.4]){limb(p,[-15.6,13.2,z],[-15.6,19,z],.4,.4,m,6);limb(p,[-10.4,13.2,z],[-10.4,19,z],.4,.4,m,6);limb(p,[-15.6,19,z],[-10.4,19,z],.4,.4,m,6);}
    for(const z of[-2.6,2.6])limb(p,[-20,0,z],[-16.2,12.4,z],.45,.45,m,6);for(let i=1;i<6;i++){const t=i/6;limb(p,[-20+3.8*t,12.4*t,-2.6],[-20+3.8*t,12.4*t,2.6],.3,.3,m,5);}
    const L=Math.hypot(24,12.4),a=Math.atan2(12.4,24);p.add(new THREE.BoxGeometry(L,.5,5.4),c,1.6,6.6,0,0,0,-a);for(const z of[-2.7,2.7])p.add(new THREE.BoxGeometry(L,1.8,.45),shade(c,.08),1.6+Math.sin(a)*.9,7.4+Math.cos(a)*.6,z,0,0,-a);p.box(4,.4,5.4,c,15,.6,0);for(const x of[-5,6])p.cyl(.4,.4,9-(x+5)*.5,6,m,x,0,0);p.g0=g0;},
  /* commercial dumpster: sloped steel body, plastic lids, fork sleeves, casters, grime */
  dumpster(p){const c='#2f5e3e',g0=p.g0;p.g0=.25;for(const x of[-10,10])for(const z of[-5.6,5.6]){p.add(new THREE.CylinderGeometry(1.3,1.3,1,10).rotateX(Math.PI/2),'#1b1c1d',x,1.3,z);p.box(1.6,1,1.6,'#3a3d40',x,1.9,z);}
    const sh=new THREE.Shape();sh.moveTo(-8,0);sh.lineTo(8,0);sh.lineTo(8,13);sh.lineTo(-5,13);sh.lineTo(-8,4);sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:25,bevelEnabled:false});g.translate(0,0,-12.5);g.rotateY(Math.PI/2);p.add(g,c,0,2.4,0);
    for(const x of[-6.4,6.4]){p.add(new THREE.BoxGeometry(12,.6,8.4),'#1d1f22',x,15.7,.3,-.06,0,0);p.box(11.6,.4,.3,'#1d1f22',x,15.2,-4.1);}
    for(const s of[-1,1]){p.box(6,1.6,16.6,'#24282b',s*7,9,0);fPl(p,{x:0,z:8.05,r:0},s*6,7,0,7,1.2,'#f2f2ee');}
    fPl(p,{x:0,z:8.04,r:0},0,4,0,22,3,'#4a3a2a');fPl(p,{x:0,z:-8.04,r:Math.PI},0,4,0,22,2.4,'#4a3a2a');p.g0=g0;},
  /* London pub: painted timber shopfront, gold fascia lettering, hanging sign, flower baskets, brick upper floors */
  pub(p,v){const g0=p.g0;p.g0=.25;const f=['#1d3b2e','#5e1a26','#1f2f5a'][v],gold='#c9a227',br='#8a4a32',F={x:0,z:17,r:0};
    gBox(p,44,40,34,br,0,0,0,0,.1);p.add(prismGeo(45,10,35.6),'#565c62',0,40,0);for(const x of[-15,15]){p.box(4,6,3,br,x,46,-8);for(const e of[-.8,.8])p.cyl(.5,.6,1.8,8,'#b5573c',x+e*1.2,52,-8);}
    fBox(p,F,0,7.4,.4,44.6,14.8,1,f);for(const x of[-12,12]){fPl(p,F,x,6.4,.92,14,9,BGLASS2);for(let i=0;i<4;i++)fPl(p,F,x-5.25+i*3.5,6.4,.94,.35,9,f);fPl(p,F,x,8.6,.94,14,.35,f);fPl(p,F,x,4.2,.93,14,1.4,'#e8c27a');}
    fBox(p,F,0,5.4,.6,6,10.8,.6,shade(f,-.2));fPl(p,F,0,5,.92,4.4,9.6,'#3b2a1e');p.add(new THREE.CircleGeometry(.4,8),gold,1.5,5,17.93);
    fBox(p,F,0,13.6,1,46,2.6,1.6,f);for(let i=0;i<9;i++)fPl(p,F,-14+i*3.5,13.6,1.82,2.4,1.4,gold);
    for(const x of[-21,21]){p.box(1.2,14.8,1.6,shade(f,.08),x,0,17.6);p.box(1.8,1.4,2,gold,x,13,17.8);}
    limb(p,[18,22,17],[18,22,24],.25,.25,'#1d1f22',4);p.box(.6,7,6,shade(f,.1),18,14.4,22);p.box(.7,5.4,4.6,'#c9a227',18,15.2,22);p.box(.8,3.8,3.4,shade(f,-.1),18,16,22);
    for(const x of[-12,12]){limb(p,[x,16,17],[x,16,19],.12,.12,'#1d1f22',3);p.ball(1.6,'#4f8a3e',x,14.6,19.6,1,1,.8,1);for(let i=0;i<5;i++)p.ball(.5,['#e84a6a','#f2c12e','#ffffff','#c45cff','#e84a6a'][i],x-1.2+i*.6,14.4+((i%2)*.6),20.6,0);}
    for(const y of[19,29])for(const x of[-13,0,13])lWin(p,F,x,y,4.6,7,'#f4f2ec','#e6e1d6',v*11+x+y);p.g0=g0;},
  /* Royal Mail-style pillar box */
  postbox(p){const r='#c8102e',g0=p.g0;p.g0=.45;p.cyl(4.2,4.4,1.6,16,'#1d1f22');p.cyl(3.8,3.8,14.4,18,r,0,1.6);p.cyl(4.5,4.5,1.2,18,r,0,16);
    p.add(new THREE.SphereGeometry(4.2,18,8,0,Math.PI*2,0,Math.PI/2).scale(1,.42,1),r,0,17.2,0);p.cyl(1,.6,.6,10,r,0,18.8);
    p.box(4.4,.8,1.4,r,0,13.6,3.6);p.box(3.6,.5,.4,'#111214',0,13.3,4.05);p.box(3,2,.2,'#f2f2ee',0,10.2,3.86);p.box(2.2,1.6,.2,'#d9b24a',0,6.6,3.86);p.g0=g0;},
  /* A-frame swing set: steel tube frame, chains, belt seats, mulch pad */
  swings(p,v){const c=['#2f78c4','#d9623a'][v],g0=p.g0;p.g0=.45;p.add(new THREE.PlaneGeometry(38,15).rotateX(-Math.PI/2),'#7a5a3e',0,.06,0);
    for(const x of[-18,18])for(const z of[-1,1])limb(p,[x+(x<0?-1.2:1.2),0,z*6.6],[x,25,0],.55,.55,c,8);limb(p,[-18,25,0],[18,25,0],.65,.65,c,8);
    for(const x of[-18,18])limb(p,[x+(x<0?-1:1),9,-4.2],[x+(x<0?-1:1),9,4.2],.35,.35,c,6);
    for(const sx of[-9,0,9]){const sw=Math.sin(sx)*.15;for(const z of[-1.3,1.3])chain(p,[sx-1.8,24.6,z],[sx-1.8+sw,6.6,z+sw]);for(const z of[-1.3,1.3])chain(p,[sx+1.8,24.6,z],[sx+1.8+sw,6.6,z+sw]);
      p.add(new THREE.BoxGeometry(5,.5,2.8),'#1d1f22',sx+sw,6.3,sw);}
    p.g0=g0;},
});
Object.assign(VARIANTS,{duck:2});

/* ================= people: realistic proportions, jointed limbs animated on the GPU, and they panic ================= */
// part ids baked into each vertex: 0 body, 1/2 thigh L/R, 5/6 shin+foot L/R, 3/4 upper arm L/R, 7/8 forearm+hand L/R
const PJ={hip:7.9,knee:4.25,sh:12.75,el:10.35,hz:.82,sz:1.98,ez:2.12};
function pLathe(p,prof,c,x,y,z,sx,sz,seg=14){const g=new THREE.LatheGeometry(prof.map(([r,h])=>new THREE.Vector2(r,h)),seg);p.add(g,c,x,y,z,0,0,0,sx,1,sz);}
const PSTYLE=[
  // shirt, sleeves(short/long), bottoms, legs(pants/skin/leggings), shoes, skin, hair, hairstyle, extras
  {top:'#b83a32',sl:0,bot:'#2f4a6e',leg:'pants',shoe:'#eeeeea',sk:'#e9bf98',hr:'#2b1d14',hs:'short'},
  {top:'#e8c14a',sl:0,bot:'#e8c14a',leg:'skin',shoe:'#a0522d',sk:'#8d5a3b',hr:'#151515',hs:'long',dress:1},
  {top:'#26324a',sl:1,bot:'#26324a',leg:'pants',shoe:'#1b1b1b',sk:'#f1cfb0',hr:'#6d4c41',hs:'short',suit:1},
  {top:'#3d7a4f',sl:1,bot:'#3a4f6e',leg:'pants',shoe:'#d9d9d4',sk:'#c68642',hr:'#2a1a10',hs:'short',hood:1,pack:'#1f2a44'},
  {top:'#b68a5a',sl:1,bot:'#2a2a2a',leg:'pants',shoe:'#3b2a20',sk:'#ffdcc0',hr:'#8a3b1c',hs:'bun',coat:1,scarf:'#a8323a',bag:'#5a2f1c'},
  {top:'#ef7a22',sl:0,bot:'#1d1d1f',leg:'skin',shoe:'#2fa0e0',sk:'#a8754f',hr:'#151515',hs:'short',shorts:1,cap:'#e8e8e8'},
  {top:'#8a8f96',sl:1,bot:'#c2ab84',leg:'pants',shoe:'#4a3628',sk:'#f0c8a6',hr:'#dcdcdc',hs:'bald',glasses:1},
  {top:'#7a4a9a',sl:1,bot:'#202024',leg:'pants',shoe:'#f2f2ee',sk:'#e0ac69',hr:'#3a2a20',hs:'pony',tote:'#d9c7a0'},
];
Object.assign(BUILD,{
  person(p,v){const S=PSTYLE[v%PSTYLE.length],g0=p.g0;p.g0=0;const sk=S.sk,top=S.coat?S.top:S.top;
    const legC=S.leg==='skin'?sk:S.bot;
    // ---- legs (thigh part 1/2, shin+foot part 5/6) ----
    for(const s of[-1,1]){const z=s*PJ.hz,L=s<0?0:1;
      p.part=1+L;limb(p,[0,PJ.hip+.2,z],[.05,PJ.knee,z*.98],.78,.56,S.shorts?S.bot:legC,8);
      if(S.shorts){limb(p,[0,PJ.hip-1.2,z],[.04,PJ.hip-3.1,z],.86,.8,S.bot,8);limb(p,[.02,PJ.hip-3.1,z],[.05,PJ.knee,z*.98],.6,.55,sk,8);}
      p.add(new THREE.SphereGeometry(.56,8,6),S.shorts||S.dress?sk:legC,.05,PJ.knee,z*.98);
      p.part=5+L;limb(p,[.05,PJ.knee,z*.98],[0,.85,z*.96],.54,.36,S.coat?S.shoe:legC,8);
      if(S.coat)limb(p,[.04,3.4,z*.97],[0,.8,z*.96],.6,.5,S.shoe,8);                                  // boots
      p.add(new THREE.SphereGeometry(1,10,6),S.shoe,.55,.5,z*.96,0,0,0,1.25,.5,.55);                  // shoe
      p.add(new THREE.BoxGeometry(2.5,.22,1.08),shade(S.shoe,-.35),.5,.11,z*.96);}                   // sole
    p.part=0;
    // ---- pelvis + torso (lathe profiles, flattened front-to-back) ----
    pLathe(p,[[0,7.1],[1.05,7.2],[1.32,7.8],[1.36,8.6],[1.2,9.2],[0,9.3]],S.dress?S.bot:S.bot,0,0,0,.72,1.18);
    const torso=[[0,8.8],[1.18,8.9],[1.12,9.6],[1.2,10.4],[1.38,11.3],[1.46,12.0],[1.38,12.6],[1.05,13.05],[.55,13.25],[0,13.3]];
    pLathe(p,torso,top,0,0,0,.74,1.32);
    if(S.dress){pLathe(p,[[1.3,9.4],[1.45,8.8],[1.85,7.5],[2.25,5.8],[0,5.8]],S.bot,0,0,0,.92,1.12,16);}
    if(S.coat){pLathe(p,[[1.3,10.5],[1.42,9.4],[1.6,7.6],[1.85,4.6],[0,4.6]],S.top,0,0,0,.92,1.15,16);
      for(let i=0;i<3;i++)p.add(new THREE.SphereGeometry(.12,5,4),'#3a2a1a',1.03,11.6-i*1.4,0);
      pLathe(p,[[1.05,13.0],[.95,13.55],[.7,13.75],[0,13.75]],S.scarf,0,0,0,1,1.05,12);
      vBox(p,.25,2.6,.5,S.scarf,1.0,11.1,.45);}
    if(S.suit){vBox(p,.05,2.9,.95,'#f4f4f2',1.06,10.25,0);vBox(p,.06,2.6,.36,'#b3202a',1.09,10.25,0);  // shirt front + tie
      for(const s of[-1,1])vBox(p,.07,2.4,.38,shade(S.top,-.2),1.06,10.6,s*.62);
      p.add(new THREE.BoxGeometry(.18,.12,.4),'#b3202a',1.12,12.45,0);}
    if(S.hood){pLathe(p,[[1.0,12.8],[1.35,12.95],[1.25,13.5],[0,13.6]],shade(S.top,-.08),-.35,0,0,.9,1.15,12);
      for(const s of[-1,1])limb(p,[1.0,12.5,s*.35],[1.05,10.8,s*.4],.06,.06,'#eeeeea',4);
      vBox(p,.1,1.4,1.9,shade(S.top,-.12),1.0,9.6,0);}
    if(S.pack){p.add(new THREE.CapsuleGeometry(1.05,1.6,3,10),S.pack,-1.55,10.9,0,0,0,0,.72,1,1.08);
      vBox(p,.4,1.3,1.6,shade(S.pack,.15),-2.25,10.2,0);for(const s of[-1,1])limb(p,[-.6,12.6,s*.9],[.9,12.4,s*.95],.14,.14,S.pack,4);}
    if(S.bag){limb(p,[0,12.85,-1.05],[1.05,9.5,1.35],.08,.08,S.bag,4);limb(p,[0,12.85,-1.05],[-1.05,9.5,1.35],.08,.08,S.bag,4);
      vBox(p,1.1,1.5,.45,S.bag,0,8.4,1.75);}
    if(S.tote){limb(p,[0,12.9,1.4],[0,9.6,1.85],.08,.08,shade(S.tote,-.3),4);vBox(p,1.9,2.0,.32,S.tote,0,8.0,1.95);}
    if(S.shorts||!S.sl&&!S.suit)p.add(new THREE.TorusGeometry(.62,.1,4,12),shade(top,-.15),0,13.05,0,HP,0,0,.78,1,1);  // collar
    // shoulders
    for(const s of[-1,1])p.add(new THREE.SphereGeometry(.68,8,6),top,0,12.55,s*1.72);
    // ---- arms (upper 3/4, forearm+hand 7/8) ----
    const slv=S.sl?top:top;
    for(const s of[-1,1]){const L=s<0?0:1,zs=s*PJ.sz,ze=s*PJ.ez;
      p.part=3+L;limb(p,[0,PJ.sh,zs],[-.08,PJ.el,ze],.5,.42,slv,8);
      if(!S.sl)limb(p,[-.04,PJ.el+1.2,ze*.99],[-.08,PJ.el,ze],.4,.38,sk,7);
      p.add(new THREE.SphereGeometry(.41,7,5),S.sl?slv:sk,-.08,PJ.el,ze);
      p.part=7+L;limb(p,[-.08,PJ.el,ze],[.05,8.25,ze*1.02],.4,.3,S.sl?slv:sk,7);
      if(S.sl)limb(p,[.04,8.6,ze*1.02],[.05,8.2,ze*1.02],.33,.31,shade(slv,-.18),7);              // cuff
      p.add(new THREE.SphereGeometry(1,8,6),sk,.08,7.65,ze*1.02,0,0,0,.33,.62,.22);                   // hand
      p.add(new THREE.SphereGeometry(.16,5,4),sk,.32,7.95,ze*.95);                                     // thumb
      if(S.suit&&s>0){vBox(p,2.4,1.7,.55,'#3b2416',.05,5.95,ze*1.05);limb(p,[-.25,7.2,ze*1.05],[.35,7.2,ze*1.05],.09,.09,'#2a1a10',4);}  // briefcase
      p.part=0;}
    // ---- neck & head (about 1/7.5 of height) ----
    limb(p,[0,13.0,0],[.06,13.95,0],.5,.46,sk,8);
    p.add(new THREE.SphereGeometry(1,14,10),sk,.08,14.9,0,0,0,0,1.02,1.18,.9);                       // cranium
    p.add(new THREE.SphereGeometry(1,10,6),sk,.34,14.35,0,0,0,0,.78,.55,.72);                        // jaw
    p.add(new THREE.ConeGeometry(.17,.42,5),sk,1.06,14.75,0,0,0,-HP+.25);                             // nose
    for(const s of[-1,1]){p.add(new THREE.SphereGeometry(.15,6,4),'#f7f7f2',.88,15.08,s*.36);p.add(new THREE.SphereGeometry(.09,5,4),'#2a1d14',.99,15.08,s*.36);
      p.add(new THREE.BoxGeometry(.06,.07,.34),shade(S.hr==='#dcdcdc'?'#888':S.hr,-.1),.93,15.32,s*.37);             // brows
      p.add(new THREE.SphereGeometry(1,6,4),shade(sk,-.06),.0,14.85,s*.9,0,0,0,.18,.32,.14);}         // ears
    p.add(new THREE.BoxGeometry(.06,.07,.42),'#a2504a',.98,14.32,0);                                  // mouth
    if(S.glasses){for(const s of[-1,1])p.add(new THREE.TorusGeometry(.2,.035,4,10),'#222',1.02,15.08,s*.36,0,HP,0);p.add(new THREE.BoxGeometry(.04,.04,.25),'#222',1.04,15.1,0);}
    const hr=S.hr;
    if(S.hs!=='bald'){const cap=new THREE.SphereGeometry(1.08,14,8,0,TAU,0,S.hs==='short'?1.35:1.55);p.add(cap,hr,-.02,14.95,0,0,0,.42,1.02,1.12,.95);}
    else{const ring=new THREE.SphereGeometry(1.06,12,6,0,TAU,1.35,.55);p.add(ring,hr,-.12,14.9,0,0,0,.3,1,1.1,.95);}
    if(S.hs==='long'){p.add(new THREE.CapsuleGeometry(.95,2.1,3,10),hr,-.55,13.9,0,0,0,0,.6,1,1.05);
      for(const s of[-1,1])p.add(new THREE.CapsuleGeometry(.32,1.6,2,6),hr,.25,13.85,s*.86);}
    if(S.hs==='bun')p.add(new THREE.SphereGeometry(.55,10,7),hr,-.85,15.7,0);
    if(S.hs==='pony'){p.add(new THREE.SphereGeometry(.28,6,5),hr,-1.0,15.3,0);limb(p,[-1.05,15.3,0],[-1.45,13.1,0],.36,.12,hr,7);}
    if(S.cap){p.add(new THREE.SphereGeometry(1.12,12,6,0,TAU,0,1.3),S.cap,.0,15.05,0,0,0,.3);p.add(new THREE.CylinderGeometry(.95,.95,.1,12,1,false,-1.2,2.4),S.cap,.65,15.55,0,0,0,-.12,1,1,1);}
    p.part=0;p.g0=g0;},
});
VARIANTS.person=PSTYLE.length;
// ---- GPU skinning-lite: rotate limb parts about hip/knee/shoulder/elbow from a per-instance (phase, run, panic) ----
const PERSON_GLSL=`attribute float aPart;attribute vec3 aAnim;
mat3 pRotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
mat3 pRotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
void personPose(inout vec3 p,inout vec3 n){
  float ph=aAnim.x,run=aAnim.y,pan=aAnim.z,pt=floor(aPart+.5);
  float mv=clamp(run*3.,0.,1.),rn=clamp((run-.42)/.4,0.,1.);
  if(pt>.5){
    float L=mod(pt,2.)>.5?-1.:1.;            // odd ids are the left (-z) limb
    bool leg=(pt<2.5)||(pt>4.5&&pt<6.5),low=pt>4.5;
    float s=sin(ph+(L<0.?0.:3.14159));
    if(leg){
      float hipA=s*(.4+.45*rn)*mv,kn=-(.12+max(0.,cos(ph+(L<0.?0.:3.14159)))*(.45+.95*rn))*mv;
      vec3 hp=vec3(0.,${PJ.hip},L*${PJ.hz}),kp=vec3(.05,${PJ.knee},L*${PJ.hz});
      if(low){mat3 R=pRotZ(kn);p=kp+R*(p-kp);n=R*n;}
      mat3 R=pRotZ(hipA);p=hp+R*(p-hp);n=R*n;
    }else{
      float armA=-s*(.32+.55*rn)*mv,elb=(.12+.95*rn)*mv;
      float up=2.7+.28*sin(ph*1.7+L*1.3+run*3.),fl=.35*sin(ph*2.9+L);
      armA=mix(armA,up,pan);elb=mix(elb,.25+fl,pan);
      vec3 sp=vec3(0.,${PJ.sh},L*${PJ.sz}),ep=vec3(-.08,${PJ.el},L*${PJ.ez});
      if(low){mat3 R=pRotZ(elb);p=ep+R*(p-ep);n=R*n;}
      mat3 R=pRotX(-L*(.06+.32*pan))*pRotZ(armA);p=sp+R*(p-sp);n=R*n;
    }
  }
  float lean=.2*rn+.06*pan*mv;mat3 B=pRotZ(-lean);p=B*p;n=B*n;
}`;
function personVS(sh,withNormal){sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+PERSON_GLSL);
  if(withNormal)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 _pp=position;personPose(_pp,objectNormal);')
    .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=_pp;');
  else sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 _nn=vec3(0.,1.,0.);personPose(transformed,_nn);');}
let PERSON_MAT=null,PERSON_DEPTH=null;
function personMat(){if(PERSON_MAT)return PERSON_MAT;PERSON_MAT=OBJ_MAT.clone();PERSON_MAT.onBeforeCompile=sh=>{patchLook(sh,true);personVS(sh,true);};PERSON_MAT.customProgramCacheKey=()=>'person';
  PERSON_DEPTH=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});PERSON_DEPTH.onBeforeCompile=sh=>personVS(sh,false);PERSON_DEPTH.customProgramCacheKey=()=>'persondepth';return PERSON_MAT;}
function personMesh(im){const a=new THREE.InstancedBufferAttribute(new Float32Array(im.cap*3),3);a.setUsage(THREE.DynamicDrawUsage);im.geometry.setAttribute('aAnim',a);im.aA=a;personMat();im.customDepthMaterial=PERSON_DEPTH;}
function personInst(o){const a=o.im.aA;a.setXYZ(o.ii,o.ph||0,o.run||0,o.panic||0);a.needsUpdate=true;}
// ---- behaviour: notice a hole that could swallow them, freeze for a beat, throw arms up, and run for it ----
let BLK=null,BLKfor=null;const BR=8;
function blockGrid(){if(BLKfor===objs)return BLK;BLKfor=objs;const n=Math.ceil(W/BR);BLK=new Uint8Array(n*n);
  for(const o of objs){if(o.wb||o.walk||o.moving||o.sail)continue;const t=o.t;if(!t||t.h<12||Math.min(t.w,t.d)<12)continue;
    const ex=(t.w)/2,ey=(t.d)/2,c=Math.abs(Math.cos(o.yaw||0)),s=Math.abs(Math.sin(o.yaw||0)),hx=c*ex+s*ey,hy=s*ex+c*ey;
    for(let j=Math.max(0,Math.floor((o.y-hy)/BR));j<=Math.min(n-1,Math.floor((o.y+hy)/BR));j++)for(let i=Math.max(0,Math.floor((o.x-hx)/BR));i<=Math.min(n-1,Math.floor((o.x+hx)/BR));i++)BLK[j*n+i]=1;}
  return BLK;}
function canRun(x,y){if(x<6||y<6||x>W-6||y>W-6)return false;if(CITYGEO&&(maskAt(x,y)&3)!==1)return false;const n=Math.ceil(W/BR);return !blockGrid()[Math.floor(y/BR)*n+Math.floor(x/BR)];}
function personStep(o,dt){
  o.sc=(o.sc??rnd(0,.2))-dt;
  if(o.sc<=0){o.sc=.1+Math.random()*.08;const[h,d]=nearestHole(o);
    if(h&&!tooBig(o,h)&&d<40+h.r*1.5){if(!o.flee){o.flee={t:0,j:rnd(-.55,.55),sp:rnd(36,46),fr:rnd(.12,.35)};if(o.walk){o.walk=null;o.wb=[o.x-14,o.y-14,o.x+14,o.y+14];}}
      o.flee.h=h;o.flee.calm=rnd(1.1,2);}}
  const F=o.flee;
  if(!F){if(o.panic>0)o.panic=Math.max(0,o.panic-dt*1.6);o.run=Math.hypot(o.vx||0,o.vy||0)/42;return false;}
  F.t+=dt;F.calm-=dt;const h=F.h;
  if(F.calm<=0||!h.alive){o.flee=null;o.wb=[o.x-14,o.y-14,o.x+14,o.y+14];o.moveT=rnd(.4,1.2);o.tvx=o.tvy=0;return false;}
  o.panic=Math.min(1,(o.panic||0)+dt*7);
  let tvx=0,tvy=0;
  if(F.t>F.fr){let ax=o.x-h.x,ay=o.y-h.y;const l=Math.hypot(ax,ay)||1;const base=Math.atan2(ay/l,ax/l)+F.j+.25*Math.sin(F.t*4.3+(o.spin||0)*7);
    let a=base;for(const da of[0,.5,-.5,1,-1,1.6,-1.6,2.3,-2.3]){const b=base+da;if(canRun(o.x+Math.cos(b)*7,o.y+Math.sin(b)*7)){a=b;break;}}
    tvx=Math.cos(a)*F.sp;tvy=Math.sin(a)*F.sp;}
  const ea=Math.min(1,dt*7);o.vx=(o.vx||0)+(tvx-(o.vx||0))*ea;o.vy=(o.vy||0)+(tvy-(o.vy||0))*ea;
  const nx=o.x+o.vx*dt,ny=o.y+o.vy*dt;if(canRun(nx,ny)||!canRun(o.x,o.y)){o.x=clamp(nx,6,W-6);o.y=clamp(ny,6,W-6);}else{o.vx*=.3;o.vy*=.3;}
  o.wb=[o.x-14,o.y-14,o.x+14,o.y+14];
  const s=Math.hypot(o.vx,o.vy);o.run=s/42;o.ph=(o.ph||0)+Math.max(s,8)*dt*.36;
  if(s>.5){o.fy=(o.fy??o.yaw)+wrapA(Math.atan2(-o.vy,o.vx)-(o.fy??o.yaw))*Math.min(1,dt*10);}
  return true;}

/* ================= boats pass UNDER bridges: a world-space mask of road decks over water; boat pixels inside it are hidden ================= */
const BRG_N=1024,BRG_U={value:null},BRG_W={value:W},BRG_DATA=new Uint8Array(BRG_N*BRG_N);
let fasMesh=null;
function buildBridgeMask(){BRG_DATA.fill(0);const FAS=[];
  if(CITYGEO&&RG&&RG.edges.length){const E=RG.edges,Nn=RG.nodes,s=BRG_N/W;
    const wet=(x,y)=>{const m=maskAt(x,y);return m===0||m===2;};
    const mark=(x,y)=>{const i=Math.floor(x*s),j=Math.floor(y*s);if(i<0||j<0||i>=BRG_N||j>=BRG_N)return;BRG_DATA[j*BRG_N+i]=255;};
    for(const e of E){const A=Nn[e.a],nx=-e.uy,ny=e.ux,hw=e.w/2+SW;
      let any=false;for(let t=0;t<=e.len&&!any;t+=6)for(const q of[-hw,0,hw])if(wet(A.x+e.ux*t+nx*q,A.y+e.uy*t+ny*q)){any=true;break;}
      if(!any)continue;
      for(const sd of[-1,1]){const q=sd*(hw+.2);let prev=null;for(let t=0;t<=e.len+.01;t+=2){const x=A.x+e.ux*t+nx*q,y=A.y+e.uy*t+ny*q,w=wet(x,y);
        if(w&&prev)FAS.push([prev[0],prev[1],x,y,sd*nx,sd*ny]);prev=w?[x,y]:null;}}
      for(let t=-2;t<=e.len+2;t+=1.2)for(let q=-hw-1;q<=hw+1;q+=1.2){const x=A.x+e.ux*t+nx*q,y=A.y+e.uy*t+ny*q;if(wet(x,y))mark(x,y);}}
    for(const N of Nn){let r=0;for(const i of N.e)r=Math.max(r,E[i].w/2+SW);if(!N.e.length)continue;
      let any=false;for(let a=0;a<8&&!any;a++)any=wet(N.x+Math.cos(a*.785)*r*.9,N.y+Math.sin(a*.785)*r*.9)||wet(N.x,N.y);if(!any)continue;
      for(let a=-r;a<=r;a+=1.2)for(let b=-r;b<=r;b+=1.2)if(a*a+b*b<=r*r&&wet(N.x+a,N.y+b))mark(N.x+a,N.y+b);}
    // grow by one texel so no slivers of hull peek through at the deck edge
    const cp=BRG_DATA.slice();for(let j=1;j<BRG_N-1;j++)for(let i=1;i<BRG_N-1;i++){const k=j*BRG_N+i;if(!cp[k]&&(cp[k-1]||cp[k+1]||cp[k-BRG_N]||cp[k+BRG_N]))BRG_DATA[k]=255;}
    for(const o of objs)if(o.k==='towerbridge'){const c=Math.cos(o.yaw||0),sn=Math.sin(o.yaw||0);
      for(let a=-o.t.w/2;a<=o.t.w/2;a+=1.2)for(let b=-o.t.d/2;b<=o.t.d/2;b+=1.2){const x=o.x+a*c+b*sn,y=o.y-a*sn+b*c;if(wet(x,y))mark(x,y);}}}
  if(fasMesh){scene.remove(fasMesh);fasMesh.geometry.dispose();fasMesh=null;}
  if(FAS.length){const P=[],Nr=[],C=[],cl=new THREE.Color();
    const quad=(x1,y1,x2,y2,ya,yb,ox,oy,c)=>{cl.set(c);const v=[[x1,ya,y1],[x2,ya,y2],[x2,yb,y2],[x1,ya,y1],[x2,yb,y2],[x1,yb,y1]];for(const p of v){P.push(...p);Nr.push(ox,0,oy);C.push(cl.r,cl.g,cl.b);}};
    for(const[x1,y1,x2,y2,ox,oy]of FAS){quad(x1,y1,x2,y2,.35,-4.5,ox,oy,'#59646e');quad(x1+ox*.3,y1+oy*.3,x2+ox*.3,y2+oy*.3,.6,-.6,ox,oy,'#8a96a0');}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nr,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
    fasMesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.2,side:THREE.DoubleSide}));fasMesh.receiveShadow=true;scene.add(fasMesh);}
  if(!BRG_U.value){BRG_U.value=new THREE.DataTexture(BRG_DATA,BRG_N,BRG_N,THREE.RedFormat,THREE.UnsignedByteType);BRG_U.value.magFilter=BRG_U.value.minFilter=THREE.NearestFilter;}
  BRG_U.value.needsUpdate=true;}
function boatShader(sh){sh.uniforms.uBrg=BRG_U;sh.uniforms.uBW=BRG_W;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBW;')
    .replace('#include <project_vertex>','#include <project_vertex>\n{vec4 bw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nbw=instanceMatrix*bw;\n#endif\nvBW=(modelMatrix*bw).xyz;}');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vBW;uniform sampler2D uBrg;uniform float uBW;`)
    .replace('void main() {',`void main() {\nif(vBW.y<90.&&texture2D(uBrg,vBW.xz/uBW).r>.5)discard;`);}
let BOAT_MAT=null,BOAT_DEPTH=null;
function boatMat(){if(BOAT_MAT)return BOAT_MAT;if(!BRG_U.value)buildBridgeMask();
  BOAT_MAT=OBJ_MAT.clone();BOAT_MAT.onBeforeCompile=sh=>{patchLook(sh,true);boatShader(sh);};BOAT_MAT.customProgramCacheKey=()=>'boat';
  BOAT_DEPTH=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});BOAT_DEPTH.onBeforeCompile=boatShader;BOAT_DEPTH.customProgramCacheKey=()=>'boatdepth';return BOAT_MAT;}

const geoCache=new Map();
function getGeo(k,v){const key=k+'|'+v;let g=geoCache.get(key);if(!g){const p=new Parts();p.g0=VEHICLES.has(k)?.45:0;BUILD[k](p,v);g=p.build();if(T[k].sc)g.scale(T[k].sc,T[k].sc,T[k].sc);geoCache.set(key,g);}return g;}
const OBJ_MAT=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0,envMapIntensity:.32});
function patchLook(sh,objects){
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aGloss;varying float vGloss;varying float vWY;varying float vVar;')
    .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vec4 wp4=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    wp4=instanceMatrix*wp4;vVar=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);
    #else
    vVar=.5;
    #endif
    vWY=(modelMatrix*wp4).y;vGloss=${objects?'aGloss':'0.'};`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vGloss;varying float vWY;varying float vVar;')
    .replace('#include <color_fragment>',`#include <color_fragment>
    float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,${objects?'.82':'.66'});${objects?'':'diffuseColor.rgb*=vec3(.9,.93,.9);'}   // a touch less candy-coloured
    ${objects?'diffuseColor.rgb*=(.93+.14*vVar)*mix(.58,1.,smoothstep(-1.,15.,vWY));':''}`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.07,vGloss);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.25,vGloss*vGloss);');}
OBJ_MAT.onBeforeCompile=sh=>patchLook(sh,true);OBJ_MAT.customProgramCacheKey=()=>'obj';
// polished steel that mirrors a sky and a city skyline (made once into an environment map)
let BEAN_MAT=null;
function beanMat(){if(!renderer)return OBJ_MAT;if(BEAN_MAT)return BEAN_MAT;const sc=new THREE.Scene(),g=new THREE.SphereGeometry(100,48,24),pa=g.attributes.position,col=[],c=new THREE.Color();
  for(let i=0;i<pa.count;i++){const y=pa.getY(i)/100;if(y>0)c.set('#b9cfe2').lerp(new THREE.Color('#f5f8fb'),Math.pow(1-y,2.2));else c.set('#bdb5a5').lerp(new THREE.Color('#6d675e'),Math.min(1,-y*2.5));col.push(c.r,c.g,c.b);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));sc.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
  for(let i=0;i<70;i++){const ang=i/70*TAU+hash(i,1)*.05,h=14+Math.pow(hash(i,3),1.6)*95,w=6+hash(i,5)*9,m=new THREE.Mesh(new THREE.BoxGeometry(w,h,8),new THREE.MeshBasicMaterial({color:new THREE.Color().setHSL(.58+hash(i,7)*.06,.14,.22+hash(i,9)*.42)}));
    m.position.set(Math.cos(ang)*(70+hash(i,8)*15),h/2-3,Math.sin(ang)*(70+hash(i,8)*15));m.lookAt(0,h/2-3,0);sc.add(m);}
  for(let i=0;i<6;i++){const cl=new THREE.Mesh(new THREE.SphereGeometry(9+hash(i,2)*8,12,8),new THREE.MeshBasicMaterial({color:'#ffffff'}));const ang=hash(i,4)*TAU;cl.position.set(Math.cos(ang)*80,45+hash(i,6)*25,Math.sin(ang)*80);cl.scale.y=.45;sc.add(cl);}
  const pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(sc,.02).texture;pm.dispose();
  return BEAN_MAT=new THREE.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:.1,envMap:env,envMapIntensity:1.05});}
// trees and bushes sway a little in the breeze (done on the graphics card, so it costs nothing)
const SWAY_U={value:0},SWAY_MAT=OBJ_MAT.clone();
SWAY_MAT.onBeforeCompile=sh=>{patchLook(sh,true);sh.uniforms.uT=SWAY_U;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;')
  .replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
  vec3 ip=instanceMatrix[3].xyz;
  #else
  vec3 ip=vec3(0.);
  #endif
  float sw=max(0.,position.y-7.)*.016;
  transformed.x+=sin(uT*1.6+ip.x*.013+ip.z*.009)*sw*1.5+sin(uT*4.1+ip.z*.05)*sw*.25;
  transformed.z+=cos(uT*1.25+ip.x*.011-ip.z*.012)*sw*1.1;`);};
SWAY_MAT.customProgramCacheKey=()=>'sway';
const MAT_FOR=k=>k==='person'?personMat():BOAT_K.has(k)?boatMat():k==='bean'?beanMat():k==='tree'||k==='sakura'||k==='bush'?SWAY_MAT:OBJ_MAT;

/* ---------- instancing ---------- */
let imeshes=[];
const dirty=new Set();
let meshByKind=new Map();
const ZERO_M=new THREE.Matrix4().compose(new THREE.Vector3(0,-9999,0),new THREE.Quaternion(),new THREE.Vector3(0,0,0));
function buildInstances(){
  for(const m of imeshes){scene.remove(m);m.dispose();}imeshes=[];meshByKind=new Map();
  const groups=new Map();
  for(const o of objs){const key=o.k+'|'+o.v;let l=groups.get(key);if(!l)groups.set(key,l=[]);l.push(o);}
  for(const[key,list]of groups){const[k,v]=key.split('|');
    const cap=list.length+Math.max(4,Math.ceil(list.length*.6));          // spare slots for things that spawn later
    const im=new THREE.InstancedMesh(getGeo(k,+v),MAT_FOR(k),cap);im.v=+v;im.cap=cap;im.slots=list.slice();im.count=list.length;
    im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;if(k==='person')personMesh(im);if(BOAT_K.has(k)){boatMat();im.customDepthMaterial=BOAT_DEPTH;}
    list.forEach((o,i)=>{o.im=im;o.ii=i;setInst(o);});
    im.instanceMatrix.needsUpdate=true;scene.add(im);imeshes.push(im);
    let arr=meshByKind.get(k);if(!arr)meshByKind.set(k,arr=[]);arr.push(im);}
}
let PALPHA=1;const _q2=new THREE.Quaternion(),_qr=new THREE.Quaternion(),_fx=new THREE.Vector3(1,0,0),_qy=new THREE.Quaternion(),_qt=new THREE.Quaternion(),_ax=new THREE.Vector3(),_up=new THREE.Vector3(0,1,0),_zero=new THREE.Vector3(0,0,0);
const GAIT={person:[.55,.02,0],duck:[.5,.24,0],pigeon:[2.4,0,.12],dog:[1.4,.05,.06],cat:[1,.04,.05]};   // [bob, waddle, nod]
function objYaw(o){
  if(o.moving)return o.road?o.cy:Math.atan2(-o.vy,o.vx);
  if((o.wb||o.walk)&&(o.vx||o.vy))o.yaw=o.fy??Math.atan2(-o.vy,o.vx);
  return o.yaw;}
// keep each instanced mesh packed: only live objects are drawn, spare capacity costs nothing
function removeInst(o){const im=o.im,last=im.count-1,lo=im.slots[last];
  if(lo!==o){im.slots[o.ii]=lo;lo.ii=o.ii;setInst(lo);}im.slots.length=last;im.count=last;dirty.add(im);}
function setInst(o){if(o.im.aA)personInst(o);objMatrix(o);o.im.setMatrixAt(o.ii,o.ghost&&!o.gone?ZERO_M:_m);dirty.add(o.im);}
function objMatrix(o){
  _qy.setFromAxisAngle(_up,objYaw(o));
  if(o.gone){_m.compose(_v.set(o.x,-9999,o.y),_qy,_zero);}
  else if(o.body||o.pose){let px,py,pz;
    if(o.body){const t=o.body.translation(),r=o.body.rotation();_qt.set(r.x,r.y,r.z,r.w);px=t.x;py=t.y;pz=t.z;
      const q=o.pp;if(q&&!o.eaten){const a=PALPHA;px=q[0]+(px-q[0])*a;py=q[1]+(py-q[1])*a;pz=q[2]+(pz-q[2])*a;_q2.set(q[3],q[4],q[5],q[6]);_q2.slerp(_qt,a);_qt.copy(_q2);}}
    else{const P=o.pose;_qt.set(P.q.x,P.q.y,P.q.z,P.q.w);px=P.x;py=P.y;pz=P.z;}
    _v.set(0,-o.h/2,0).applyQuaternion(_qt);_v.x+=px;_v.y+=py;_v.z+=pz;
    const sc=o.eaten?Math.max(.25,1-o.eatT*.7):1;_m.compose(_v,_qt,_s.set(sc,sc,sc));}
  else if(o.fall){const f=o.fall,h=f.h,p=Math.min(1,f.t),e=p*p;
    const k=Math.min(1,p*1.25)*.85,px=o.x+(h.x-o.x)*k,pz=o.y+(h.y-o.y)*k;
    const py=-e*(o.h*1.25+o.r*2+30);
    _ax.set(f.az,0,-f.ax);_qt.setFromAxisAngle(_ax,Math.min(1.5,f.t0+p*2.4));_qt.multiply(_qy);
    const s=1-p*.35;_m.compose(_v.set(px,py,pz),_qt,_s.set(s,s,s));}
  else if(o.tilt){_qt.setFromAxisAngle(_ax.set(o.tdz,0,-o.tdx),o.tilt);
    _v.set(o.x-o.pvx,0,o.y-o.pvz).applyQuaternion(_qt);_v.x+=o.pvx;_v.z+=o.pvz;_qt.multiply(_qy);_m.compose(_v,_qt,_s.set(1,1,1));}
  else{const sc=o.spawnT<1?Math.max(.001,backOut(o.spawnT)):1;let y=0;
    if(o.moving&&o.road){y=.35*Math.sin(animT*13+o.spin*9);if(o.lean){_qr.setFromAxisAngle(_fx,o.lean);_qy.multiply(_qr);}}
    else if(o.moving&&o.sail){y=.22*Math.sin(animT*1.7+o.spin*6);_qr.setFromAxisAngle(_fx,.035*Math.sin(animT*1.3+o.spin*4));_qy.multiply(_qr);}
    else if(o.ph&&(o.vx||o.vy)){const s=Math.sin(o.ph),G=GAIT[o.k]||GAIT.dog;y=Math.abs(s)*G[0];if(G[1]){_qr.setFromAxisAngle(_fx,s*G[1]);_qy.multiply(_qr);}if(G[2]){_qr.setFromAxisAngle(_ax.set(0,0,1),Math.cos(o.ph*2)*G[2]);_qy.multiply(_qr);}}
    _m.compose(_v.set(o.x,y,o.y),_qy,_s.set(sc,sc,sc));}
}

/* ---------- ground (painted once into a texture) ---------- */
const gcv=document.createElement('canvas');let g=null;
const groundTex=new THREE.CanvasTexture(gcv);groundTex.colorSpace=THREE.SRGBColorSpace;
groundTex.anisotropy=renderer?.capabilities.getMaxAnisotropy() ?? 1;
const STENCIL_GROUND={stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilFail:THREE.KeepStencilOp,stencilZFail:THREE.KeepStencilOp,stencilZPass:THREE.KeepStencilOp};
const groundMat=new THREE.MeshStandardMaterial({map:groundTex,roughness:.95,metalness:0,envMapIntensity:.18,...STENCIL_GROUND});groundMat.onBeforeCompile=sh=>{patchLook(sh,false);sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>','diffuseColor.rgb*=vec3(.86,.88,.85);diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114))),diffuseColor.rgb,1.12);\n#include <roughnessmap_fragment>');};groundMat.customProgramCacheKey=()=>'gnd';
const ground=new THREE.Mesh(new THREE.PlaneGeometry(W,W).rotateX(-Math.PI/2),groundMat);
ground.position.set(W/2,0,W/2);ground.receiveShadow=true;ground.renderOrder=-1;scene.add(ground);
const outer=new THREE.Mesh(new THREE.PlaneGeometry(W*6,W*6).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:'#83c98a',roughness:.95,metalness:0,...STENCIL_GROUND}));
outer.position.set(W/2,-3,W/2);outer.renderOrder=-1;outer.receiveShadow=true;scene.add(outer);

function rr(x,y,w,h,r){g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);}
function disk(x,y,r,col){g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();}
function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h);}
function rounded(x,y,w,h,r,col){g.fillStyle=col;rr(x,y,w,h,r);g.fill();}
function line(x,y,xx,yy,col,width=1){g.strokeStyle=col;g.lineWidth=width;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();}
function paintGround(){
  const size=Math.min(3584,renderer?.capabilities.maxTextureSize ?? 2048);
  if(gcv.width!==size){gcv.width=gcv.height=size;}
  g=gcv.getContext('2d');const S=size/W;g.setTransform(S,0,0,S,0,0);
  if(CITYGEO){paintCity();groundTex.needsUpdate=true;buildGroundMask();return;}
  rect(0,0,W,W,'#6f7f89');
  // road texture speckle
  for(let i=0;i<2600;i++)disk(hash(i,1)*W,hash(i,2)*W,1.2,'rgba(255,255,255,.05)');
  const park='#94d894',homes='#b1df9b',shops='#e5dac5',city='#d6d7d6';
  for(const b of blocks){
    if(b.type==='water'){rect(b.x-5,b.y-5,BLOCK+10,BLOCK+10,'#5fb6df');
      for(let k=0;k<26;k++){const wx=b.x+hash(b.x,b.y,k)*BLOCK,wy=b.y+hash(b.y,b.x,k+5)*BLOCK;line(wx,wy,wx+14,wy,'rgba(255,255,255,.45)',2);}
      // railings where roads cross the water
      for(const x of[b.x-5,b.x+BLOCK+5])line(x,b.y-5,x,b.y+BLOCK+5,'#b0bec5',3);
      for(const y of[b.y-5,b.y+BLOCK+5])line(b.x-5,y,b.x+BLOCK+5,y,'#b0bec5',3);continue;}
    rect(b.x-5,b.y-5,BLOCK+10,BLOCK+10,'#8d9da6');
    rounded(b.x-3,b.y-3,BLOCK+6,BLOCK+6,10,'#e9e1d1');
    for(let s=10;s<BLOCK;s+=24){line(b.x+s,b.y+1,b.x+s,b.y+10,'rgba(150,140,120,.25)',1);line(b.x+s,b.y+BLOCK-10,b.x+s,b.y+BLOCK-1,'rgba(150,140,120,.25)',1);
      line(b.x+1,b.y+s,b.x+10,b.y+s,'rgba(150,140,120,.25)',1);line(b.x+BLOCK-10,b.y+s,b.x+BLOCK-1,b.y+s,'rgba(150,140,120,.25)',1);}
    rounded(b.x+11,b.y+11,BLOCK-22,BLOCK-22,7,b.type==='park'?park:(b.type==='houses'||b.type==='rows')?homes:b.type==='shops'?shops:b.type==='fun'?'#f6dfc9':b.type==='civic'?'#dfe7cf':b.type==='stadium'?'#d9d6cf':b.type==='mall'?'#a6d88c':b.type==='plaza'?'#ddd6c8':b.type==='times'?'#cbc6bf':b.type==='temple'?'#e9dfc4':city);
    if(b.type==='park'){const cx=b.x+BLOCK/2,cy=b.y+BLOCK/2;
      rounded(cx-7,b.y+11,14,BLOCK-22,5,'#ead9b1');rounded(b.x+11,cy-7,BLOCK-22,14,5,'#ead9b1');
      for(let i=0;i<60;i++){const xx=b.x+19+hash(b.x,b.y,i)*282,yy=b.y+19+hash(b.y,b.x,i+49)*282;
}
    }else if(b.type==='fun'){
      for(let xx=b.x+11;xx<b.x+BLOCK-11;xx+=29)for(let yy=b.y+11;yy<b.y+BLOCK-11;yy+=29)
        if(((xx-b.x)/29+(yy-b.y)/29|0)%2)rect(xx,yy,Math.min(29,b.x+BLOCK-11-xx),Math.min(29,b.y+BLOCK-11-yy),'rgba(255,170,190,.25)');
      const cc=['#ff6f91','#5ec8f2','#ffd23a','#7ed957','#b37bff'];

    }else if(b.type==='houses'){

      for(const ix of[b.x+BLOCK*.25,b.x+BLOCK*.75])for(const iy of[b.y+BLOCK*.25,b.y+BLOCK*.75])rounded(ix-5,iy+20,10,46,3,'#e8ddc2');
    }else{
      for(let xx=b.x+16;xx<b.x+BLOCK-8;xx+=24)line(xx,b.y+12,xx,b.y+BLOCK-12,'rgba(255,255,255,.18)',1);
      for(let yy=b.y+16;yy<b.y+BLOCK-8;yy+=24)line(b.x+12,yy,b.x+BLOCK-12,yy,'rgba(104,110,112,.09)',1);}
  }
  for(let i=0;i<=N;i++){const c=ROAD/2+i*(BLOCK+ROAD);
    for(const o of[-ROAD/2+9,ROAD/2-9]){line(0,c+o,W,c+o,'rgba(238,242,229,.35)',2);line(c+o,0,c+o,W,'rgba(238,242,229,.35)',2);}
    for(let t=0;t<W;t+=76){rounded(t+9,c-1.7,34,3.4,1,'rgba(255,236,170,.8)');rounded(c-1.7,t+9,3.4,34,1,'rgba(255,236,170,.8)');}}
  for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){const x=ROAD/2+i*(BLOCK+ROAD),y=ROAD/2+j*(BLOCK+ROAD);
    rect(x-ROAD/2+3,y-ROAD/2+3,ROAD-6,ROAD-6,'#6f7f89');
    for(let q=-3;q<=3;q++){const col='rgba(248,247,230,.75)';
      rounded(x+q*8-3,y-ROAD/2-14,6,14,1,col);rounded(x+q*8-3,y+ROAD/2,6,14,1,col);
      rounded(x-ROAD/2-14,y+q*8-3,14,6,1,col);rounded(x+ROAD/2,y+q*8-3,14,6,1,col);}}
  if(CITIES[cityId].scramble){const[si,sj]=CITIES[cityId].scramble,x=ROAD/2+si*(BLOCK+ROAD),y=ROAD/2+sj*(BLOCK+ROAD);
    g.save();g.translate(x,y);for(const a of[Math.PI/4,-Math.PI/4]){g.save();g.rotate(a);for(let q=-6;q<=6;q++)rounded(q*7-2.5,-50,5,100,1,'rgba(248,247,230,.8)');g.restore();}g.restore();}
  if(CITIES[cityId].special){for(const b of blocks)if(b.type==='mall'){rounded(b.x+11,b.y+BLOCK/2-12,BLOCK-22,24,6,'#e9dcb6');}}
  groundTex.needsUpdate=true;buildGroundMask();
}

/* ---------- holes in 3D ---------- */
const maskGeo=new THREE.CircleGeometry(1,56).rotateX(-Math.PI/2);
const maskMat=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,stencilWrite:true,stencilRef:1,
  stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp,stencilFail:THREE.ReplaceStencilOp,stencilZFail:THREE.ReplaceStencilOp});
// ---- the mouth: glossy rolled lips, a swirling throat, curved fangs, a wiggly tongue, big shiny eyes ----
const wellGeo=new THREE.CylinderGeometry(1,1,1,72,12,true);
const THROAT_VS=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const THROAT_FS=`uniform float uT;uniform vec3 uTint;varying vec2 vUv;
void main(){float d=1.-vUv.y;                                        // 0 at the lips, 1 at the bottom
  float a=vUv.x*6.2831853;
  float swirl=sin(a*7.+d*18.-uT*5.)*.5+.5;                             // spiral ridges sliding down
  float rings=sin(d*40.-uT*9.)*.5+.5;
  vec3 c=mix(uTint,vec3(.02,0.,.01),pow(d,.55));
  c*=.5+.85*swirl*(1.-d*.7)+.18*rings*(1.-d);
  c+=uTint*.35*pow(1.-d,6.);                                           // warm glow just under the lips
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;
const floorGeo=new THREE.CircleGeometry(1,48).rotateX(-Math.PI/2);
const floorMat=new THREE.MeshBasicMaterial({color:'#050102',fog:false});
const tongueGeo=(()=>{const g=new THREE.SphereGeometry(1,40,24),p=g.attributes.position;   // a tongue with a groove down the middle
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y>0)p.setY(i,y*(1-.55*Math.exp(-x*x*18)));p.setZ(i,z*(1+.12*Math.max(0,z)));}
  g.computeVertexNormals();return g;})();
const lipsGeo=new THREE.TorusGeometry(1.0,.115,24,160).rotateX(Math.PI/2).scale(1,.78,1);
const lipInGeo=new THREE.TorusGeometry(.9,.045,14,128).rotateX(Math.PI/2);
const toothGeo=(()=>{const pts=[];for(let i=0;i<=10;i++){const t=i/10;pts.push(new THREE.Vector2(Math.max(.001,(1-t)*(1-t*.25)*.5),t));}
  const g=new THREE.LatheGeometry(pts,14),p=g.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const y=p.getY(i);p.setZ(i,p.getZ(i)+y*y*.35);_c.set('#e9dcc0').lerp(new THREE.Color('#fffef8'),y);c[i*3]=_c.r;c[i*3+1]=_c.g;c[i*3+2]=_c.b;}  // curved, ivory at the base
  g.setAttribute('color',new THREE.BufferAttribute(c,3));g.computeVertexNormals();return g;})();
const teethGeo=(()=>{const parts=[],up=new THREE.Vector3(0,1,0),n=22;
  for(let i=0;i<n;i++){const a=i/n*TAU,front=Math.abs(wrapA(a-HP))<.42;if(front&&Math.abs(wrapA(a-HP))<.12)continue;
    const big=Math.abs(Math.abs(wrapA(a-HP))-.24)<.08,s=big?1.9:.8+.25*hash(i,3);
    const dir=new THREE.Vector3(-Math.cos(a),-.75,-Math.sin(a)).normalize();
    const g=toothGeo.clone(),q=new THREE.Quaternion().setFromUnitVectors(up,dir);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a)*.92,.05,Math.sin(a)*.92),q,new THREE.Vector3(.12*s,.24*s,.12*s)));
    parts.push(g);}
  const out=new THREE.BufferGeometry(),tot=parts.reduce((s,g)=>s+g.index.count,0),P=new Float32Array(tot*3),N=new Float32Array(tot*3),C=new Float32Array(tot*3);let o=0;
  for(const g of parts){const n=g.toNonIndexed();P.set(n.attributes.position.array,o);N.set(n.attributes.normal.array,o);C.set(n.attributes.color.array,o);o+=n.attributes.position.array.length;}
  out.setAttribute('position',new THREE.BufferAttribute(P,3));out.setAttribute('normal',new THREE.BufferAttribute(N,3));out.setAttribute('color',new THREE.BufferAttribute(C,3));return out;})();
const eyeGeo=new THREE.SphereGeometry(1,40,28),irisGeo=new THREE.SphereGeometry(1,28,18),pupilGeo=new THREE.SphereGeometry(1,24,16),
  lidGeo=new THREE.SphereGeometry(1,40,20,0,TAU,0,Math.PI*.5),browGeo=new THREE.CapsuleGeometry(.5,1.6,6,14).rotateZ(HP);
const glowGeo=new THREE.RingGeometry(1,1.55,96,1).rotateX(-Math.PI/2);
const GLOW_FS=`uniform vec3 uTint;uniform float uA;varying vec2 vUv;void main(){float r=length(vUv-.5)*2.;float t=clamp((r-.645)/.355,0.,1.);gl_FragColor=vec4(uTint,uA*pow(1.-t,2.2));
  #include <colorspace_fragment>
}`;
const glowMatFor=c=>new THREE.ShaderMaterial({uniforms:{uTint:{value:new THREE.Color(c)},uA:{value:.55}},vertexShader:THROAT_VS,fragmentShader:GLOW_FS,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc});
const haloGeo=new THREE.RingGeometry(1.2,1.26,96).rotateX(-Math.PI/2);
const glossy=(c,r=.32,env=.35)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:0,envMap:beanMat().envMap,envMapIntensity:env});
let EYE_MAT=null,PUPIL_MAT=null,GLINT_MAT=null,TEETH_MAT=null,TONGUE_MAT=null;
function sharedMouthMats(){if(EYE_MAT)return;EYE_MAT=glossy('#ffffff',.18,.6);PUPIL_MAT=glossy('#101018',.12,.8);GLINT_MAT=new THREE.MeshBasicMaterial({color:'#ffffff'});
  TEETH_MAT=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:0,envMap:beanMat().envMap,envMapIntensity:.45});TONGUE_MAT=glossy('#d4486f',.35,.3);}
const SHARED_MATS=new Set();
function holeMeshes(h){sharedMouthMats();
  const mask=new THREE.Mesh(maskGeo,maskMat);mask.renderOrder=-2;
  const tint=h.look?new THREE.Color('#2e2822'):h.theme==='blackhole'?new THREE.Color('#000000'):h.theme==='whirl'?new THREE.Color('#0d4a40'):new THREE.Color(h.color).lerp(new THREE.Color('#5a0a22'),.55);
  const wellMat=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uTint:{value:tint}},vertexShader:THROAT_VS,fragmentShader:THROAT_FS,side:THREE.BackSide});
  const well=new THREE.Mesh(wellGeo,wellMat);
  const floor=new THREE.Mesh(floorGeo,floorMat);
  const tongue=new THREE.Mesh(tongueGeo,TONGUE_MAT);
  const lk=h.look;   // a ward level: a busted Chicago pothole (asphalt rim, gravel), its broken edge tinted with the player's colour
  const lipMat=lk?glossy('#3a3e44',.92,.05):skinLipMat(h.skin,h.color),lipInMat=glossy(lk?'#1c1e21':shade(h.color,-.45),.5,.2);
  const lips=new THREE.Mesh(lipsGeo,lipMat);lips.castShadow=true;
  const lipIn=new THREE.Mesh(lipInGeo,lipInMat);
  const teeth=new THREE.Mesh(teethGeo,TEETH_MAT);
  const glow=new THREE.Mesh(glowGeo,glowMatFor((SKINS[h.skin]&&SKINS[h.skin].glow)||h.color));glow.renderOrder=1;
  const eyes=new THREE.Group(),lidMat=glossy(shade(h.color,-.08),.35,.35),browMat=glossy(lk?'#16181b':shade(h.color,-.55),.45,.2),irisMat=glossy(lk?'#1b1f24':'#2a2238',.2,.6),E=[];
  for(const side of[-1,1]){const e={side,w:new THREE.Mesh(eyeGeo,EYE_MAT),i:new THREE.Mesh(irisGeo,irisMat),p:new THREE.Mesh(pupilGeo,PUPIL_MAT),g:new THREE.Mesh(pupilGeo,GLINT_MAT),
      l:new THREE.Mesh(lidGeo,lidMat),b:new THREE.Mesh(browGeo,browMat)};
    e.w.castShadow=true;eyes.add(e.w,e.i,e.p,e.g,e.l,e.b);E.push(e);}
  const face=lk?potholeFace(h):h.theme?themeDeco(h.theme):null;if(face)eyes.add(face.g);
  const parts=[mask,well,floor,tongue,lips,lipIn,teeth,glow,eyes];
  let halo=null;if(!h.bot){halo=new THREE.Mesh(haloGeo,new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.5,depthWrite:false}));parts.push(halo);}
  for(const m of parts){m.frustumCulled=false;m.traverse(c=>c.frustumCulled=false);scene.add(m);}
  const el=document.createElement('div');el.className='hl';
  el.innerHTML='<div class="hn"><span class="lv">1</span><span class="nm"></span></div><div class="bars"><div class="bar"><i></i></div><span class="nx"></span></div>';
  el.querySelector('.bar i').style.background=h.color;$('labels').appendChild(el);
  h.chomp=0;h.blink=rnd(1,4);h.mvx=0;h.mvy=0;
  h.m={deco:face,mask,well,floor,tongue,lips,lipIn,teeth,glow,eyes,E,halo,parts,el,lv:el.querySelector('.lv'),nm:el.querySelector('.nm'),fill:el.querySelector('.bar i'),nx:el.querySelector('.nx'),
    own:[wellMat,lipMat,lipInMat,glow.material,lidMat,browMat,irisMat,halo&&halo.material].concat(face?face.mats:[])};
}
// Ward levels: the player is a pothole, seen from straight above: a jagged ring of broken asphalt round the hole, cracks running
// out into the street and gravel round the inside edge. No face.
// Everything is in units of the hole's radius, in the eyes group; north (-z) is the top.
// the ward bots: everything in units of the hole's radius, lying round the hole in the eyes group
const DECO_VS=`varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
function themeDeco(th){const g=new THREE.Group(),mats=[],M=(c,r=.5,e=.2,x)=>{const m=glossy(c,r,e);if(x)Object.assign(m,x);mats.push(m);return m;};let tick=null;
  if(th==='donut'){   // a fat glazed donut, a bit wider than the hole, with sprinkles and twinkling sparkles
    const dough=new THREE.Mesh(new THREE.TorusGeometry(1.45,.5,20,64).rotateX(HP),M('#d9984f',.65,.1));dough.scale.y=.85;dough.position.y=.08;dough.castShadow=true;g.add(dough);
    const ice=new THREE.Mesh(new THREE.TorusGeometry(1.45,.47,18,64).rotateX(HP),M('#ff8fc8',.25,.35));ice.scale.y=.6;ice.position.y=.28;g.add(ice);
    const cols=['#ffffff','#ffe14d','#4dd2ff','#7cff6b','#b06bff','#ff5a5a'];
    for(let i=0;i<70;i++){const a=hash(i,41)*TAU,d=1.45+(hash(i,42)-.5)*.62,y=.28+.6*.47*Math.sqrt(Math.max(0,1-((d-1.45)/.47)**2));
      const o=new THREE.Mesh(new THREE.CapsuleGeometry(.025,.09,2,6),M(cols[i%cols.length],.4,.2));o.position.set(Math.cos(a)*d,y+.01,Math.sin(a)*d);o.rotation.set(HP,0,hash(i,43)*TAU);g.add(o);}
    const sp=[],sm=M('#ffffff',.1,.2,{emissive:new THREE.Color('#ffffff'),emissiveIntensity:1.4});
    for(let i=0;i<16;i++){const a=hash(i,44)*TAU,d=1.45+(hash(i,45)-.5)*.6,o=new THREE.Mesh(new THREE.OctahedronGeometry(.06,0),sm);o.position.set(Math.cos(a)*d,.62,Math.sin(a)*d);o.scale.y=.4;g.add(o);sp.push(o);}
    tick=t=>{sp.forEach((o,i)=>{const k=Math.max(0,Math.sin(t*3+i*1.7));o.scale.set(.3+k*1.4,.4,.3+k*1.4);o.rotation.y=t+i;});};}
  else{   // black hole: a glowing swirling disc of hot gas; whirlpool: green Chicago River water swirling down, with foam
    const bh=th==='blackhole',U={uT:{value:0}};
    const disc=new THREE.Mesh(new THREE.RingGeometry(.98,bh?2.1:2.0,96,4).rotateX(-HP),new THREE.ShaderMaterial({uniforms:U,vertexShader:DECO_VS,transparent:true,depthWrite:false,side:THREE.DoubleSide,
      blending:bh?THREE.AdditiveBlending:THREE.NormalBlending,
      fragmentShader:`uniform float uT;varying vec2 vP;void main(){float d=length(vP),a=atan(vP.y,vP.x);float o=1.-smoothstep(${bh?'1.3,2.1':'1.45,2.0'},d);`+(bh?
        `float s=.5+.5*sin(a*3.-d*7.+uT*3.);float s2=.5+.5*sin(a*7.+d*11.-uT*4.);vec3 c=mix(vec3(1.,.85,.5),vec3(1.,.42,.1),smoothstep(1.,1.4,d));c=mix(c,vec3(.55,.2,1.),smoothstep(1.35,1.9,d));
         float ring=exp(-pow((d-1.03)*22.,2.));gl_FragColor=vec4(c*(.5+.7*s*s2)+vec3(1.)*ring,o*(.5+.5*s)+ring);}`:
        `float s=.5+.5*sin(a*4.+d*9.+uT*3.5);float f=smoothstep(.72,1.,.5+.5*sin(a*9.+d*16.+uT*4.5));vec3 c=mix(vec3(.04,.33,.28),vec3(.16,.62,.5),s*.6+(d-1.)*.25);c=mix(c,vec3(.92,.98,.95),f*smoothstep(1.,1.3,d)*.8);
         gl_FragColor=vec4(c,o*.96);}`)}));
    disc.position.y=.03;disc.renderOrder=2;mats.push(disc.material);g.add(disc);
    let sparks=null;if(bh){sparks=[];const sm=new THREE.MeshBasicMaterial({color:'#ffa94d',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});mats.push(sm);const sg=new THREE.SphereGeometry(.035,8,6);
      for(let i=0;i<34;i++){const o=new THREE.Mesh(sg,sm);o.userData={a:hash(i,51)*TAU,p:hash(i,52),s:.6+hash(i,53)*.6};g.add(o);sparks.push(o);}}
    let boat=null;if(!bh){boat=new THREE.Group();const hull=new THREE.Mesh(new THREE.BoxGeometry(.22,.1,.5),M('#ffd23f',.4,.2));hull.position.y=.06;const cab=new THREE.Mesh(new THREE.BoxGeometry(.16,.1,.24),M('#ffffff',.4,.2));cab.position.set(0,.15,-.03);boat.add(hull,cab);g.add(boat);}
    tick=t=>{U.uT.value=t;
      if(sparks)for(const o of sparks){const u=o.userData,f=((t*.35*u.s+u.p)%1),d=2.9-1.95*f*f,a=u.a+f*5.5;   // stars spiral in faster and faster, then vanish over the edge
        o.position.set(Math.cos(a)*d,.2+.25*(1-f),Math.sin(a)*d);const k=(f<.1?f*10:1)*(1-Math.max(0,f-.85)/.15);o.rotation.y=-a;o.scale.set(k,k*.7,k*(1.5+f*5));}   // stretched along the way it is flying
      if(boat){const a=-t*.9;boat.position.set(Math.cos(a)*1.6,0,Math.sin(a)*1.6);boat.rotation.y=-a;}};}
  return{g,mats,tick};}
function potholeFace(h){const g=new THREE.Group(),mats=[],M=(c,r=.9,e=.05,x)=>{const m=glossy(c,r,e);if(x)Object.assign(m,x);mats.push(m);return m;},
    pf={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2},
    flat=(shape,m,y)=>{const geo=new THREE.ShapeGeometry(shape,40);geo.rotateX(Math.PI/2);m.side=THREE.DoubleSide;const o=new THREE.Mesh(geo,m);o.position.y=y;o.receiveShadow=true;g.add(o);return o;},
    jag=(cx,cz,rx,rz,amt,n,seed)=>{const sh=new THREE.Shape();for(let i=0;i<n;i++){const a=i/n*TAU,k=1+(hash(i,seed)-.5)*amt,x=cx+Math.cos(a)*rx*k,z=cz+Math.sin(a)*rz*k;i?sh.lineTo(x,z):sh.moveTo(x,z);}sh.closePath();return sh;};
  // the broken asphalt round the hole (reaching north far enough to hold the eyes), with the hole cut out
  const rim=jag(0,-.3,1.62,1.78,.22,34,11);const hole=new THREE.Path();hole.absarc(0,0,1.02,0,TAU,true);rim.holes.push(hole);flat(rim,M('#30343a',.95,.03,pf),.012);
  const lip=jag(0,0,1.22,1.22,.16,26,12);const h2=new THREE.Path();h2.absarc(0,0,1.02,0,TAU,true);lip.holes.push(h2);flat(lip,M('#'+new THREE.Color('#5c6168').lerp(new THREE.Color(h.color),.26).getHexString(),.92,.04,pf),.02);
  // cracks running out into the street, and loose bits of pavement
  const crk=M('#1a1c20',.95,0,pf);for(let i=0;i<9;i++){let a=hash(i,21)*TAU,x=Math.cos(a)*1.45,z=-.3+Math.sin(a)*1.6;
    for(let k=0;k<3;k++){const b=a+(hash(i*3+k,22)-.5)*1.1,L=.32+hash(i,23)*.25,nx=x+Math.cos(b)*L,nz=z+Math.sin(b)*L;
      const o=new THREE.Mesh(new THREE.PlaneGeometry(L,.045).rotateX(-HP),crk);o.position.set((x+nx)/2,.015,(z+nz)/2);o.rotation.y=-b;g.add(o);x=nx;z=nz;}}
  const rub=M('#6d7279',.9,.05,{flatShading:true});for(let i=0;i<6;i++){const a=hash(i,31)*TAU,d=1.75+hash(i,32)*.4,o=new THREE.Mesh(new THREE.DodecahedronGeometry(.09+hash(i,33)*.06,0),rub);
    o.position.set(Math.cos(a)*d,.04,-.3+Math.sin(a)*d*1.05);o.scale.y=.5;o.rotation.y=a;g.add(o);}
  // loose gravel round the inside edge and tumbling down the sides
  const grv=[M('#8a8d91',.95,.02,{flatShading:true}),M('#6b6e72',.95,.02,{flatShading:true}),M('#a09a90',.95,.02,{flatShading:true})],gg=new THREE.DodecahedronGeometry(1,0);
  for(let i=0;i<90;i++){const a=hash(i,61)*TAU,inner=i<60,d=inner?.9+hash(i,62)*.2:.97,y=inner?.03:-.08-hash(i,63)*.55,sz=.035+hash(i,64)*.05;
    const o=new THREE.Mesh(gg,grv[i%3]);o.position.set(Math.cos(a)*d,y,Math.sin(a)*d);o.scale.set(sz,sz*.6,sz*(.8+hash(i,65)*.5));o.rotation.set(hash(i,66)*3,hash(i,67)*3,0);g.add(o);}
  return{g,mats};}
function disposeHole(h){if(!h.m)return;for(const m of h.m.parts)scene.remove(m);for(const mt of h.m.own)if(mt)mt.dispose();h.m.el.remove();h.m=null;}
function syncHole(h,now){const m=h.m;if(!m)return;const vis=h.alive;
  for(const p of m.parts)p.visible=vis;
  if(vis&&h.theme){m.lips.visible=m.lipIn.visible=m.teeth.visible=m.tongue.visible=false;for(const e of m.E)for(const k of['w','i','p','g','l','b'])e[k].visible=false;}   // no face at all: each one is its own thing
  if(vis&&h.look){m.tongue.visible=m.lips.visible=m.lipIn.visible=m.teeth.visible=false;for(const e of m.E)for(const k of['w','i','p','g','l','b'])e[k].visible=false;}   // the pothole is just broken asphalt and gravel round the hole
  if(!vis){m.el.style.display='none';return;}
  const r=h.r,t=now/1000,c=h.chomp,breath=1+.012*Math.sin(t*2.2+h.x*.01);
  m.mask.position.set(h.x,0,h.y);m.mask.scale.set(r,1,r);
  m.well.position.set(h.x,-1.5*r,h.y);m.well.scale.set(r,3*r,r);m.well.material.uniforms.uT.value=t;
  m.floor.position.set(h.x,-3*r+.5,h.y);m.floor.scale.set(r,1,r);
  m.tongue.position.set(h.x+Math.sin(t*3.1)*.04*r,-.72*r+Math.sin(t*4.3)*.03*r,h.y+.02*r);m.tongue.scale.set(.34*r,.11*r*(1+.25*c),.5*r);m.tongue.rotation.y=Math.sin(t*2.3)*.18;
  const ls=r*breath*(1+.07*c);m.lips.position.set(h.x,.03*r,h.y);m.lips.scale.set(ls,r*(1-.2*c),ls);
  m.lipIn.position.set(h.x,-.02*r,h.y);m.lipIn.scale.set(ls,r,ls);
  m.teeth.position.set(h.x,0,h.y);m.teeth.scale.set(r*breath*(1+.07*c),r*(1-.55*c),r*breath*(1+.07*c));
  m.glow.position.set(h.x,.6,h.y);m.glow.scale.set(r,1,r);m.glow.material.uniforms.uA.value=.38+.12*Math.sin(t*3+h.y*.01)+.35*c;
  m.eyes.position.set(h.x,0,h.y);m.eyes.scale.setScalar(r);
  const blink=h.blink<.13?1:0,lid=-1.2+1.95*Math.max(blink,c*.5);     // eyelids roll down to blink
  _ax.set(h.mvx*.75,Math.sin(PITCH),Math.cos(PITCH)+h.mvy*.75).normalize();
  if(m.deco&&m.deco.tick)m.deco.tick(t,h);
  if(h.look){for(const e of m.E){const ex=e.side*.42,ez=-1.42,lx=h.mvx*.08,lz=h.mvy*.08,bl=blink?.15:1;   // flat cartoon eyes on the face, seen from above
      e.w.position.set(ex,.03,ez);e.w.scale.set(.3,.05,.27*bl);e.i.position.set(ex+lx,.06,ez+lz);e.i.scale.set(.15,.04,.15*bl);
      e.p.position.set(ex+lx*1.2,.08,ez+lz*1.2);e.p.scale.set(.09,.03,.09*bl);e.g.position.set(ex+lx-.04,.1,ez+lz-.04);e.g.scale.set(.035,.02,.035);
      e.l.visible=false;e.b.position.set(ex,.05,ez-.36-.04*c);e.b.scale.set(.22,.04,.06);e.b.rotation.set(0,e.side*.42,0);}}
  else for(const e of m.E){const ex=e.side*.33,ey=.34+.015*Math.sin(t*2.2),ez=-.92;
    e.w.position.set(ex,ey,ez);e.w.scale.setScalar(.25);
    const lx=_ax.x*.15,ly=_ax.y*.15,lz=_ax.z*.15;
    e.i.position.set(ex+lx,ey+ly,ez+lz);e.i.scale.setScalar(.14);
    e.p.position.set(ex+lx*1.2,ey+ly*1.2,ez+lz*1.2);e.p.scale.setScalar(.085);
    e.g.position.set(e.p.position.x-.04,e.p.position.y+.06,e.p.position.z+.075);e.g.scale.setScalar(.034);
    e.l.position.set(ex,ey,ez);e.l.scale.setScalar(.262);e.l.rotation.set(lid,0,(h.bot?.32:-.12)*e.side);
    e.b.position.set(ex,ey+.31+(h.bot?-.01:.03)+.03*c,ez+.05);e.b.scale.set(.14,.06,.06);e.b.rotation.set(0,0,(h.bot?-.42:.24)*-e.side);}
  if(m.halo){const pl=Math.sin(now*.004)*.5+.5;m.halo.position.set(h.x,.4,h.y);const s=r*1.18+2+pl*3;m.halo.scale.set(s,1,s);m.halo.material.opacity=.2+.25*pl;}
}

/* ================= War on Potholes: the alder's patch trucks =================
   Ward levels only, single player. Trucks drive out after GO and chase the nearest pothole they can patch.
   A truck that catches you patches you: you lose 3 levels (at level 1 you are patched for good, and lose).
   A pothole big enough (TRUCK_EAT_R) eats the truck for bonus points instead. The 311 meter fills as the
   city gets eaten; each stage sends one more truck and makes them all a bit faster. */
let TRUCKS=[],CALLS=0,CALL_STAGE=0,patchedOut=false;
const TRUCK_EAT_R=46,TRUCK_PTS=30,CALL_STEPS=[0,110,280,520],CALL_MAX=520;
const WAR=()=>!!(city.ward&&!MP.on);
let TRUCK_MATS=null;
function truckMesh(){const M=TRUCK_MATS||(TRUCK_MATS={org:glossy('#ff7a1a',.45,.25),dk:glossy('#3a3d42',.6,.2),tar:glossy('#141517',.9,.05),wh:glossy('#f4f4f0',.4,.2),
    gl:glossy('#9fd3ec',.15,.7),tyre:glossy('#151515',.8,.1),lt:new THREE.MeshStandardMaterial({color:'#ffc400',emissive:new THREE.Color('#ff9d00'),emissiveIntensity:1})});
  const g=new THREE.Group(),B=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o;};
  B(16,15,22,M.org,19,10.5,0);B(1,6,17,M.gl,27.2,13,0);B(36,13,24,M.dk,-7,9.5,0);B(32,2.5,20,M.tar,-7,16.6,0);B(52,2.4,24.6,M.wh,0,6,0);
  const bar=B(4,2,18,M.lt,18,19,0);
  for(const x of[-17,16])for(const z of[-11,11]){const w=new THREE.Mesh(new THREE.CylinderGeometry(5,5,4,14).rotateX(HP),M.tyre);w.position.set(x,5,z);g.add(w);}
  // steam off the hot asphalt
  const st=[];for(let i=0;i<3;i++){const o=new THREE.Mesh(new THREE.SphereGeometry(3,8,6),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.35,depthWrite:false}));o.position.set(-14+i*7,20,0);g.add(o);st.push(o);}
  g.userData={bar,st};scene.add(g);return g;}
function farRoadPt(){let best=null,bd=-1;for(let i=0;i<30;i++){const p=randRoadPt();if(!p)break;const d=Math.min(...holes.filter(h=>h.alive).map(h=>Math.hypot(h.x-p[0],h.y-p[1])));if(d>bd){bd=d;best=p;}if(d>900)break;}return best||[W/2,W/2];}
function newTruck(){const[x,y]=farRoadPt();return{x,y,a:rnd(0,TAU),target:null,wp:null,think:0,cool:1,stuck:0,gone:false,sink:0,respawn:0,mesh:truckMesh()};}
function clearTrucks(){for(const t of TRUCKS){scene.remove(t.mesh);t.mesh.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.opacity!==undefined&&o.material.transparent)o.material.dispose();});}TRUCKS=[];CALLS=0;CALL_STAGE=0;patchedOut=false;}
function nearTruck(h){let b=null,bd=1e9;for(const t of TRUCKS){if(t.gone)continue;const d=Math.hypot(t.x-h.x,t.y-h.y);if(d<bd){bd=d;b=t;}}return b?[b,bd]:null;}
function fleeDir(h){if(h.r>=TRUCK_EAT_R)return null;const n=nearTruck(h);if(!n||n[1]>h.r+170)return null;const[t,d]=n;return[(h.x-t.x)/(d||1),(h.y-t.y)/(d||1)];}
function trucksTick(dt){if(!WAR())return false;
  const st=CALL_STEPS.filter(c=>CALLS>=c).length-1;
  if(st>CALL_STAGE){CALL_STAGE=st;showMsg(['','311 is ringing! Another patch truck!','311 is ANGRY! More trucks, faster!','311 is FURIOUS! All trucks out!'][st],1.8);buzz(40);}
  if(!TRUCKS.length)toast('Alderman '+city.ward.alder.split(' ').slice(1).join(' ')+"'s patch trucks are rolling!");
  while(TRUCKS.length<1+CALL_STAGE)TRUCKS.push(newTruck());
  const sp=(100+player.r*1.6)*(.6+.08*CALL_STAGE);
  for(const t of TRUCKS){
    if(t.sink>0){t.sink+=dt;if(t.sink>.8){t.sink=0;t.gone=true;t.respawn=8;t.mesh.visible=false;}continue;}
    if(t.gone){t.respawn-=dt;if(t.respawn<=0){const[x,y]=farRoadPt();Object.assign(t,{x,y,gone:false,cool:1,target:null});t.mesh.visible=true;t.mesh.scale.setScalar(1);}continue;}
    t.cool=Math.max(0,t.cool-dt);t.think-=dt;
    if(t.think<=0){t.think=.35;let best=null,bd=1e9;
      for(const h of holes){if(!h.alive||h.r>=TRUCK_EAT_R||h.patchT>0)continue;const d=Math.hypot(h.x-t.x,h.y-t.y)*(h===player?.85:1);if(d<bd){bd=d;best=h;}}
      t.target=t.cool>0||t.stuck>1.2?null:best;
      if(!t.target&&(!t.wp||Math.hypot(t.wp[0]-t.x,t.wp[1]-t.y)<50||t.stuck>1.2)){t.wp=randRoadPt()||[t.x,t.y];t.stuck=0;}}
    const tx=t.target?t.target.x:t.wp?t.wp[0]:t.x,ty=t.target?t.target.y:t.wp?t.wp[1]:t.y;
    t.a+=clamp(wrapA(Math.atan2(ty-t.y,tx-t.x)-t.a),-dt*3.2,dt*3.2);
    let moved=false;for(const off of[0,.45,-.45,.9,-.9,1.5,-1.5]){const a=t.a+off,nx=t.x+Math.cos(a)*sp*dt,ny=t.y+Math.sin(a)*sp*dt;
      if(canRun(nx,ny)&&canRun(nx+Math.cos(a)*22,ny+Math.sin(a)*22)){t.x=nx;t.y=ny;if(off)t.a+=off*dt*4;moved=true;break;}}
    t.stuck=moved?Math.max(0,t.stuck-dt):t.stuck+dt;if(!moved)t.a+=dt*2;}
  for(const h of holes)if(h.patchT>0)h.patchT-=dt;
  for(const t of TRUCKS){if(t.gone||t.sink)continue;
    for(const h of holes){if(!h.alive)continue;const d=Math.hypot(h.x-t.x,h.y-t.y);if(d>h.r*.8+8)continue;
      if(h.r>=TRUCK_EAT_R){eatTruck(t,h);break;}
      if(t.cool<=0&&!(h.patchT>0)){if(patchHole(t,h))return true;break;}}}
  return false;}
function eatTruck(t,h){t.sink=.01;t.target=null;const pts=Math.round(TRUCK_PTS*PMUL);h.score+=pts;grow(h,TRUCK_PTS);h.chomp=1;
  addPopup(t.x,t.y,'+'+pts+' PATCH TRUCK!','#ff7a1a',h===player?h:null);if(h===player){chime();buzz(60);shake=Math.max(shake,8);}}
function patchHole(t,h){h.patchT=2.5;t.cool=3;t.target=null;t.wp=randRoadPt();
  if(h.lvl<=1){   // already as small as it gets: patched for good
    if(h===player){patchedOut=true;addPopup(h.x,h.y,'PATCHED!','#ff7a1a',h);buzz(200);shake=Math.max(shake,14);updateHud();endGame();return true;}
    addPopup(h.x,h.y,'PATCHED!','#ff7a1a');h.alive=false;h.respawn=3;setLevel(h,1);return false;}
  const L=Math.max(1,h.lvl-3);h.lvl=L;h.xp=lvPts(L);h.rFrom=h.r;h.rTo=lvR(L);h.lvT=0;
  addPopup(h.x,h.y,'PATCHED! -3 levels','#ff7a1a',h===player?h:null);if(h===player){buzz(90);shake=Math.max(shake,10);}return false;}
function syncTrucks(now){const t0=now/1000;for(const t of TRUCKS){const g=t.mesh;if(!g.visible)continue;
  g.position.set(t.x,0,t.y);g.rotation.y=-t.a;
  if(t.sink>0){const k=Math.min(1,t.sink/.8);g.position.y=-k*40;g.scale.setScalar(1-k*.7);g.rotation.y+=k*4;}
  g.userData.bar.material.emissiveIntensity=Math.sin(t0*12)>0?1.4:.2;
  g.userData.st.forEach((o,i)=>{const f=(t0*.8+i/3)%1;o.position.y=18+f*16;o.scale.setScalar(.6+f*1.6);o.material.opacity=.4*(1-f);});}}

/* ================= holes / players ================= */
// War on Potholes (ward levels): every hole is a pothole in its own colour. Three skins turn it into a sparkly donut, a
// Chicago River whirlpool (it has really happened) or a black hole, and they still play exactly like a pothole.
const WARD_SKIN3D={donut:'donut',blackhole:'blackhole',whirlpool:'whirl'};
function wardLook(h){h.look=h.theme=null;if(!city.ward)return;const th=WARD_SKIN3D[h.skin];if(th)h.theme=th;else h.look={pot:1};}
const BOTS=[['Muncher','#ff9f1c'],['Gulpy','#2ec4b6'],['Captain Crumb','#8e44ad'],['Snacky','#e71d36'],['Big Bertha','#3a86ff'],['Zoomer','#06d6a0'],['Chompy','#ffbe0b']];
const COLORS=['#ff5a5f','#3a86ff','#8338ec','#06d6a0','#ffbe0b','#ff70a6','#fb5607'];
let holes=[],player=null,mode='easy',roundLen=120,timeLeft=120,state='menu',myColor=COLORS[0],winBy='time',goal=1050,timeLen=120,raceT=0;
/* ---- levels: growth fills a bar; size only changes on level-up ---- */
// Each level costs 20 points until about level 7, then 21% more per level. Each level = 10% bigger. No top level.
// each level costs 21% more than the last, and above level 15 that step keeps growing, so levels get harder and harder
const PK=window.__pk||.3,LV_COSTS=[0];{let c=6;for(let L=1;L<400;L++){LV_COSTS[L]=Math.round(Math.max(6,c*PK));c=Math.min(1e12,c*(1.21+.008*Math.max(0,L-12)));}}
const LSTEP=1.15,LV_COST=L=>10*L;   // each level costs more than the last, accelerating   // Hole.io style: each level costs 10 more than the last (+10, +20, +30...)
const _oldCost=L=>LV_COSTS[Math.min(L,399)];   // gentler above level 20 so 30+ is reachable   // points to go from level L to L+1
const LV_TOTAL=[0,0];for(let L=1;L<400;L++)LV_TOTAL[L+1]=LV_TOTAL[L]+LV_COST(L);
const lvR0=L=>1.331*(18+200/(1+Math.exp(-(L-30)/8))-200/(1+Math.exp(29/8)));
const LVR=(()=>{const a=[];for(let L=0;L<=400;L++)a[L]=L<=28?lvR0(L):a[L-1]*Math.max(1.03,1.056-.0012*(L-28));return a;})();
const lvR=L=>LVR[Math.max(0,Math.min(400,Math.round(L)))];   // S-curve: slow start, steady middle, levels off near r=210   // hole area grows with your score, like Hole.io
const lvPts=L=>LV_TOTAL[Math.min(L,400)];                                  // total points needed to reach level L
const lvOf=xp=>{let L=1;while(L<399&&LV_TOTAL[L+1]<=xp)L++;return L;};
function lvProg(h){return clamp((h.xp-lvPts(h.lvl))/(lvPts(h.lvl+1)-lvPts(h.lvl)),0,1);}
const backOut=t=>{const c=1.9;t-=1;return 1+(c+1)*t*t*t+c*t*t;};
function setLevel(h,L){h.lvl=Math.max(1,L);h.xp=lvPts(h.lvl);h.r=h.rTo=lvR(h.lvl);h.lvT=1;}
function grow(h,pts){h.xp+=pts;const L=lvOf(h.xp);
  if(L>h.lvl){h.lvl=L;h.rFrom=h.r;h.rTo=lvR(L);h.lvT=0;h.chomp=1;
    if(h===player){addPopup(h.x,h.y,'LEVEL UP!','#ffd23a',h);lvlSound();buzz(30);shake=Math.max(shake,6);}}}
function mkHole(name,color,bot){return{xp:0,lvl:1,rTo:R0,rFrom:R0,lvT:1,name,color,bot,x:0,y:0,r:R0,score:0,alive:true,respawn:0,dx:0,dy:0,think:0,target:null,wx:0,wy:0,spd:bot?(mode==='easy'?rnd(.82,1):rnd(.95,1)):1};}
function spawn(h){
  for(let t=0;t<60;t++){const p=randRoadPt();if(!p)break;const[x,y]=p;if(x<120||y<120||x>W-120||y>W-120)continue;h.x=x;h.y=y;
    if(holes.every(o=>o===h||!o.alive||Math.hypot(o.x-x,o.y-y)>o.r+h.r+250))break;}
  h.alive=true;h.target=null;
}

/* ================= audio ================= */
let AC=null,muted=false,lastS=0;
function initAudio(){try{if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();}catch(e){}}
function sfx(size,kind){if(!AC||muted)return;const now=AC.currentTime;if(now-lastS<.07&&kind!=='big')return;lastS=now;
  try{const o=AC.createOscillator(),v=AC.createGain();o.type=kind==='big'?'square':'sine';
    const f=kind==='big'?220:clamp(900-size*9,140,900);o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(f*.45,now+(kind==='big'?.35:.13));
    v.gain.setValueAtTime(kind==='big'?.12:.16,now);v.gain.exponentialRampToValueAtTime(.001,now+(kind==='big'?.4:.16));
    o.connect(v).connect(AC.destination);o.start(now);o.stop(now+.45);}catch(e){}}
function chime(){if(!AC||muted)return;const now=AC.currentTime;[523,659,784,1047].forEach((f,i)=>{try{const o=AC.createOscillator(),v=AC.createGain();o.type='triangle';
  o.frequency.value=f;v.gain.setValueAtTime(.0001,now+i*.08);v.gain.exponentialRampToValueAtTime(.12,now+i*.08+.02);v.gain.exponentialRampToValueAtTime(.001,now+i*.08+.3);
  o.connect(v).connect(AC.destination);o.start(now+i*.08);o.stop(now+i*.08+.32);}catch(e){}});}
function lvlSound(){if(!AC||muted)return;const now=AC.currentTime;try{const o=AC.createOscillator(),v=AC.createGain();o.type='triangle';
  o.frequency.setValueAtTime(330,now);o.frequency.exponentialRampToValueAtTime(990,now+.28);v.gain.setValueAtTime(.0001,now);v.gain.exponentialRampToValueAtTime(.16,now+.03);
  v.gain.exponentialRampToValueAtTime(.001,now+.4);o.connect(v).connect(AC.destination);o.start(now);o.stop(now+.42);}catch(e){}}
function buzz(ms){try{navigator.vibrate&&navigator.vibrate(ms);}catch(e){}}

/* ================= input ================= */
const keys={};let touch=null,mouse=null;
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key.startsWith('Arrow'))e.preventDefault();});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
canvas.addEventListener('pointerdown',e=>{initAudio();if(e.pointerType!=='mouse')touch={id:e.pointerId,ox:e.clientX,oy:e.clientY,x:e.clientX,y:e.clientY};});
canvas.addEventListener('pointermove',e=>{if(touch&&e.pointerId===touch.id){touch.x=e.clientX;touch.y=e.clientY;}else if(e.pointerType==='mouse')mouse={x:e.clientX,y:e.clientY};});
const endT=e=>{if(touch&&e.pointerId===touch.id)touch=null;};
canvas.addEventListener('pointerup',endT);canvas.addEventListener('pointercancel',endT);
canvas.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')mouse=null;});
const ray=new THREE.Raycaster(),groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0),_hit=new THREE.Vector3(),_ndc=new THREE.Vector2();
function inputDir(){
  let x=(keys.arrowright||keys.d?1:0)-(keys.arrowleft||keys.a?1:0),y=(keys.arrowdown||keys.s?1:0)-(keys.arrowup||keys.w?1:0);
  if(x||y){const m=Math.hypot(x,y);return[x/m,y/m];}
  if(touch){let dx=touch.x-touch.ox,dy=touch.y-touch.oy,m=Math.hypot(dx,dy);
    if(m>45){touch.ox=touch.x-dx/m*45;touch.oy=touch.y-dy/m*45;m=45;dx=touch.x-touch.ox;dy=touch.y-touch.oy;}
    return m<4?[0,0]:[dx/45,dy/45];}
  if(mouse&&player){_ndc.set(mouse.x/CW*2-1,-(mouse.y/CH)*2+1);ray.setFromCamera(_ndc,camera);
    if(ray.ray.intersectPlane(groundPlane,_hit)){const dx=_hit.x-player.x,dy=_hit.z-player.y,m=Math.hypot(dx,dy);
      if(m<player.r*.4)return[0,0];const k=Math.min(1,m/(player.r+90))/m;return[dx*k,dy*k];}}
  return[0,0];
}

/* ================= game flow ================= */
let pend={pts:0,t:0},tilting=new Set();
let unlocked=new Set(),popups=[],toastT=0,msgT=0,boardT=0,shake=0;
const cam={x:W/2,y:W/2,D:1200};
function clearBanners(){$('msg').classList.remove('flyover');$('wardCard').classList.add('hidden');msgT=0;toastT=0;$('msg').style.display='none';$('toast').classList.remove('show');}

/* ---------- streets as real geometry: crisp curbs, sidewalks and paint at any zoom ---------- */
let roadMesh=null;
function buildRoadMesh(){
  if(roadMesh){scene.remove(roadMesh);roadMesh.geometry.dispose();roadMesh=null;}
  if(!RG.edges.length)return;
  const P=[],C=[],col=new THREE.Color(),E=RG.edges,Nn=RG.nodes,US=!city.left;
  const SU=[],SURF={'#c4c0b6':1,'#aaa59a':1,'#a9a49a':1,'#b9b4aa':2,'#8d99a3':2,'#eceae0':3,'#e3b53c':3,'#9fc47e':4,'#6a6d70':5,'#3a3d40':5};
  const tri=(ax,az,bx,bz,cx,cz,y,c)=>{col.set(c);P.push(ax,y,az,bx,y,bz,cx,y,cz);const su=SURF[c]||0;for(let i=0;i<3;i++){C.push(col.r,col.g,col.b);SU.push(su);}};
  const quad=(a,b,c,d,y,cl)=>{tri(a[0],a[1],c[0],c[1],b[0],b[1],y,cl);tri(a[0],a[1],d[0],d[1],c[0],c[1],y,cl);};
  // a strip along edge e: from distance t0 to t1, between side offsets q0 and q1
  const strip=(e,t0,t1,q0,q1,y,cl)=>{const A=Nn[e.a],nx=-e.uy,ny=e.ux,p=(t,q)=>[A.x+e.ux*t+nx*q,A.y+e.uy*t+ny*q];quad(p(t0,q0),p(t1,q0),p(t1,q1),p(t0,q1),y,cl);};
  const disc=(x,z,r,y,cl,n=14)=>{for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU;tri(x,z,x+Math.cos(a1)*r,z+Math.sin(a1)*r,x+Math.cos(a0)*r,z+Math.sin(a0)*r,y,cl);}};
  // a rectangle centred at (x,z), long side along (ux,uz)
  const box=(x,z,ux,uz,len,wid,y,cl)=>{const nx=-uz,nz=ux,l=len/2,w=wid/2;quad([x-ux*l-nx*w,z-uz*l-nz*w],[x+ux*l-nx*w,z+uz*l-nz*w],[x+ux*l+nx*w,z+uz*l+nz*w],[x-ux*l+nx*w,z-uz*l+nz*w],y,cl);};
  const SIDE='#c4c0b6',DECK='#a9a49a',CURB='#b9b4aa',ASPH='#4d5054',WEAR='#46494d',PAINT='#eceae0',YEL='#e3b53c';
  // ---- chain edges through gentle bends into one continuous centre-line so every layer is mitred, not overlapped ----
  const outDir=(i,n)=>{const e=E[i];return e.a===n?[e.ux,e.uy]:[-e.ux,-e.uy];};
  const joinable=n=>{const N=Nn[n];if(N.e.length!==2)return false;const a=E[N.e[0]],b=E[N.e[1]];
    if(a.w!==b.w||!!a.blvd!==!!b.blvd||!!a.bridge!==!!b.bridge||N.e[0]===N.e[1])return false;const p=outDir(N.e[0],n),q=outDir(N.e[1],n);return p[0]*q[0]+p[1]*q[1]<-.42;};
  const J=Nn.map((_,n)=>joinable(n)),used=new Uint8Array(E.length),CH=[],e2c=new Int32Array(E.length);
  const walk=(start,i0)=>{const ns=[start],es=[];let n=start,i=i0;
    while(true){used[i]=1;es.push(i);const e=E[i],m=e.a===n?e.b:e.a;ns.push(m);if(m===start||!J[m])break;const nx=Nn[m].e[0]===i?Nn[m].e[1]:Nn[m].e[0];if(used[nx])break;n=m;i=nx;}
    return{ns,es};};
  for(let n=0;n<Nn.length;n++)if(!J[n])for(const i of Nn[n].e)if(!used[i])CH.push(walk(n,i));
  for(let i=0;i<E.length;i++)if(!used[i])CH.push(walk(E[i].a,i));
  for(const C of CH){const e0=E[C.es[0]];C.e=e0;C.w=e0.w;C.bridge=!!e0.bridge;C.blvd=!!e0.blvd;
    const V=C.ns.map(n=>[Nn[n].x,Nn[n].y]),m=V.length-1,loop=C.ns[0]===C.ns[m]&&J[C.ns[0]];C.V=V;C.S=[0];
    for(let i=0;i<m;i++)C.S.push(C.S[i]+Math.hypot(V[i+1][0]-V[i][0],V[i+1][1]-V[i][1])||C.S[i]);C.L=C.S[m];
    const sn=i=>{const d=Math.hypot(V[i+1][0]-V[i][0],V[i+1][1]-V[i][1])||1;return[-(V[i+1][1]-V[i][1])/d,(V[i+1][0]-V[i][0])/d];};
    C.M=V.map((_,i)=>{let a,b;if(i===0||i===m){if(!loop)return sn(i===0?0:m-1);a=sn(m-1);b=sn(0);}else{a=sn(i-1);b=sn(i);}
      let x=a[0]+b[0],y=a[1]+b[1];const l=Math.hypot(x,y)||1;x/=l;y/=l;const k=1/Math.max(.45,x*a[0]+y*a[1]);return[x*k,y*k];});
    for(const i of C.es)e2c[i]=CH.indexOf(C);}
  const cpt=(C,i,f,q)=>{const A=C.V[i],B=C.V[i+1],M0=C.M[i],M1=C.M[i+1];return[A[0]+(B[0]-A[0])*f+q*(M0[0]+(M1[0]-M0[0])*f),A[1]+(B[1]-A[1])*f+q*(M0[1]+(M1[1]-M0[1])*f)];};
  const cstrip=(C,s0,s1,q0,q1,y,cl)=>{s0=Math.max(0,s0);s1=Math.min(C.L,s1);if(s1-s0<.05)return;
    for(let i=0;i<C.V.length-1;i++){const a=C.S[i],b=C.S[i+1];if(b<=s0||a>=s1||b-a<1e-6)continue;const f0=(Math.max(s0,a)-a)/(b-a),f1=(Math.min(s1,b)-a)/(b-a);
      quad(cpt(C,i,f0,q0),cpt(C,i,f1,q0),cpt(C,i,f1,q1),cpt(C,i,f0,q1),y,cl);}};
  const cat=(C,s)=>{let i=0;while(i<C.V.length-2&&C.S[i+1]<s)i++;const a=C.S[i],b=C.S[i+1],f=b>a?(s-a)/(b-a):0,A=C.V[i],B=C.V[i+1],d=(b-a)||1;
    return{x:A[0]+(B[0]-A[0])*f,y:A[1]+(B[1]-A[1])*f,ux:(B[0]-A[0])/d,uy:(B[1]-A[1])/d};};
  const maxW=N=>{let m=0;for(const i of N.e)m=Math.max(m,E[i].w);return m;};
  const ends=Nn.map((N,n)=>!J[n]);
  // 1) sidewalks (+ concrete joints)   2) curbs   3) asphalt
  for(const C of CH)cstrip(C,0,C.L,-(C.w/2+SW),C.w/2+SW,.1,C.bridge?DECK:SIDE);
  Nn.forEach((N,n)=>{if(ends[n])disc(N.x,N.y,maxW(N)/2+SW,.1,SIDE,N.e.length>2?20:12);});
  for(const C of CH){if(C.bridge)continue;for(let t=6;t<C.L-4;t+=13)for(const s of[-1,1])cstrip(C,t,t+.9,s*(C.w/2+3),s*(C.w/2+SW),.12,'#aaa59a');}
  for(const C of CH)cstrip(C,0,C.L,-(C.w/2+2.6),C.w/2+2.6,.18,CURB);
  Nn.forEach((N,n)=>{if(ends[n])disc(N.x,N.y,maxW(N)/2+2.6,.18,CURB,N.e.length>2?20:12);});
  for(const C of CH)cstrip(C,0,C.L,-C.w/2,C.w/2,.26,ASPH);
  Nn.forEach((N,n)=>{if(ends[n])disc(N.x,N.y,maxW(N)/2,.26,ASPH,N.e.length>2?20:12);});
  // where each street's paint starts/stops near a junction
  // how far along street e the other streets at this junction reach (angle-aware, so slanted crossings don't overlap)
  const cw=(nid,e)=>{const N=Nn[nid];if(N.e.length<3)return 0;const ie=E.indexOf(e),u=outDir(ie,nid);let m=0;
    for(const i of N.e){if(i===ie)continue;const f=E[i],v=outDir(i,nid),c=u[0]*v[0]+u[1]*v[1],sn=Math.max(.34,Math.sqrt(Math.max(0,1-c*c)));
      m=Math.max(m,Math.min(170,(f.w/2+SW*.4)/sn+(e.w/2)*Math.abs(c)/sn-SW*.4));}return m;};
  for(const C of CH){const e=C.e,eL=E[C.es[C.es.length-1]],n0=C.ns[0],n1=C.ns[C.ns.length-1],ma=cw(n0,e),mb=cw(n1,eL),
      a=ma?ma+SW+26:(Nn[n0].e.length===1?2:0),b=C.L-(mb?mb+SW+26:(Nn[n1].e.length===1?2:0)),n=lanesOf(e),med=C.blvd?8:0,lw=(C.w/2-med)/n;
    // patches, cracks and manholes
    for(let t=24,k=0;t<C.L-24;t+=55+hash(k,n0)*110,k++){const q=(hash(n1,k)-.5)*C.w*.7,P0=cat(C,t),x=P0.x-P0.uy*q,z=P0.y+P0.ux*q,h=hash(k,n1);
      if(h<.35){disc(x,z,4.2,.29,'#6a6d70',10);disc(x,z,3.3,.3,'#3a3d40',10);}
      else if(h<.75)box(x,z,P0.ux,P0.uy,14+hash(k,7)*18,6+hash(k,9)*6,.28,'#4f5256');
      else box(x,z,P0.ux*.8-P0.uy*.6,P0.uy*.8+P0.ux*.6,10+hash(k,3)*10,.9,.29,'#3d4043');}
    if(b-a<10)continue;
    // tyre-worn strips in each lane
    if(!C.bridge)for(const s of[-1,1])for(let k=0;k<n;k++){const c=s*(med+lw*(k+.5));for(const o of[-6.5,6.5])cstrip(C,a-10,b+10,c+o-2.2,c+o+2.2,.27,WEAR);}
    if(C.blvd){cstrip(C,a-14,b+14,-9.5,9.5,.31,CURB);cstrip(C,a-12,b+12,-7.5,7.5,.33,'#9fc47e');}
    // centre line: double yellow in the US, dashed white in London/Tokyo; none on narrow back streets
    if(!C.blvd&&C.w>=56){if(US){for(const o of[-2.6,2.6])cstrip(C,a,b,o-1.1,o+1.1,.36,YEL);}
      else for(let t=a;t<b;t+=30)cstrip(C,t,Math.min(b,t+16),-1.3,1.3,.36,PAINT);}
    for(let k=1;k<n;k++)for(const s of[-1,1]){const q=s*(med+lw*k);for(let t=a;t<b;t+=32)cstrip(C,t,Math.min(b,t+14),q-1.2,q+1.2,.36,PAINT);}
    if(n>1)for(const s of[-1,1])cstrip(C,a,b,s*(C.w/2-5),s*(C.w/2-3.4),.36,PAINT);
    if(C.bridge)for(const s of[-1,1])cstrip(C,0,C.L,s*(C.w/2+SW-3),s*(C.w/2+SW-1),.38,'#8d99a3');}
  // crosswalks, stop lines and turn arrows at each junction
  Nn.forEach((N,ni)=>{if(N.e.length<3||N.scr)return;for(const i of N.e){const e=E[i],C=CH[e2c[i]],s=e.a===ni?1:-1,m=cw(ni,e),d=m+SW*.5+9;if(C.L<d+30||e.bridge)continue;
    const ux=e.ux*s,uz=e.uy*s,nx=-e.uy,nz=e.ux,cx=N.x+ux*d,cz=N.y+uz*d;
    for(let q=-e.w/2+6.5;q<=e.w/2-6;q+=9)box(cx+nx*q,cz+nz*q,ux,uz,16,5.4,.38,PAINT);
    const sg=(US?-s:s),sx=cx+ux*12,sz=cz+uz*12,half=e.w/2-(e.blvd?8:1);
    box(sx+nx*sg*(half/2+(e.blvd?8:0)),sz+nz*sg*(half/2+(e.blvd?8:0)),nx,nz,half,3.4,.38,PAINT);
    const n=lanesOf(e);if(n>1&&e.len>d+90){const med=e.blvd?8:0,lw=(e.w/2-med)/n;
      for(let k=0;k<n;k++){const q=sg*(med+lw*(k+.5)),ax=cx+ux*44+nx*q,az=cz+uz*44+nz*q;   // arrow pointing toward the junction
        box(ax+ux*6,az+uz*6,ux,uz,14,2.4,.38,PAINT);tri(ax-ux*1,az-uz*1,ax-ux*8+nx*4.5,az-uz*8+nz*4.5,ax-ux*8-nx*4.5,az-uz*8-nz*4.5,.38,PAINT);}}}});
  // Shibuya-style scramble crossing
  {const G=CITYGEO;if(G&&G.scramble){let best=null,bd=1e9;
    for(let n=0;n<Nn.length;n++){const N=Nn[n];if(N.e.length!==4)continue;   // only a clean, square four-way crossing gets the diagonal zebras
      const an=N.e.map(i=>{const d=outDir(i,n);return Math.atan2(d[1],d[0]);}).sort((a,b)=>a-b);let sq=true;
      for(let k=0;k<4;k++){const g=(k<3?an[k+1]:an[0]+TAU)-an[k];if(Math.abs(g-HP)>.3)sq=false;}
      if(!sq)continue;const d=Math.hypot(N.x-G.scramble[0],N.y-G.scramble[1]);if(d<bd&&d<500){bd=d;best=N;}}
    if(best){best.scr=1;const n=Nn.indexOf(best),d0=outDir(best.e[0],n),base=Math.atan2(d0[1],d0[0]);let r=0;for(const i of best.e)r=Math.max(r,E[i].w/2);
      for(const a of[base+Math.PI/4,base-Math.PI/4]){const ux=Math.cos(a),uz=Math.sin(a),L=r*2*1.2;for(let q=-3;q<=3;q++)box(best.x-uz*q*7,best.y+ux*q*7,ux,uz,L,5,.39,PAINT);}
}}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  const nm=new Float32Array(P.length);for(let i=1;i<nm.length;i+=3)nm[i]=1;geo.setAttribute('normal',new THREE.BufferAttribute(nm,3));geo.setAttribute('aSurf',new THREE.Float32BufferAttribute(SU,1));
  roadMesh=new THREE.Mesh(geo,ROAD_MAT);roadMesh.receiveShadow=true;roadMesh.frustumCulled=false;scene.add(roadMesh);}
const ROAD_MAT=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.88,metalness:0,envMapIntensity:.2,...STENCIL_GROUND});ROAD_MAT.onBeforeCompile=sh=>patchLook(sh,false);ROAD_MAT.customProgramCacheKey=()=>'road';

/* ================= realistic ground: world-space detail shaders for grass, paving, paths, water and streets ================= */
const GNOISE=`
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.7);a*=.5;}return s/.9375;}
`;
/* material mask derived from the painted zone map: R grass, G water, B gravel/sand, rest paving */
const gmcv=document.createElement('canvas');gmcv.width=gmcv.height=1536;
const gMaskTex=new THREE.CanvasTexture(gmcv);gMaskTex.colorSpace=THREE.NoColorSpace;gMaskTex.minFilter=THREE.LinearFilter;gMaskTex.generateMipmaps=false;
function buildGroundMask(){const n=gmcv.width,c=gmcv.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=true;c.drawImage(gcv,0,0,n,n);
  const im=c.getImageData(0,0,n,n),d=im.data;
  for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];let R=0,G=0,B=0;
    if(b>r+35&&b>g+5)G=255;else if(g>r+16&&g>b+8)R=255;else if(r>=g&&g>=b&&r-b>40)B=255;
    d[i]=R;d[i+1]=G;d[i+2]=B;d[i+3]=255;}
  c.putImageData(im,0,0);gMaskTex.needsUpdate=true;}
const GU={uT:SWAY_U,GW:{value:W},gMask:{value:gMaskTex}};
// a ward level: grow the world until the ward holds about as much land as Chicago (70% of the base map),
// keeping its real shape; streets, blocks and buildings stay their normal size, so there are just more of them
function wardW(wd){const ll=geoLL(wd.lat,wd.lon,wd.m);let a=0;const P=wd.poly.map(([lon,lat])=>ll(lat,lon));
  for(let i=0,j=P.length-1;i<P.length;j=i++)a+=(P[j][0]+P[i][0])*(P[j][1]-P[i][1]);
  const f=Math.abs(a/2)/(PW*PW);return WBASE*clamp(Math.sqrt(.7/Math.max(f,.01)),1,2.8);}
function setW(w){w=Math.round(w/16)*16;if(w===W)return;W=w;MN=W/MR;ON=W/OR;SC=W/PW;MASK=new Uint8Array(MN*MN);OCC=new Uint8Array(ON*ON);
  GU.GW.value=W;BRG_W.value=W;BLKfor=null;const k=W/WBASE;
  ground.scale.set(k,1,k);ground.position.set(W/2,0,W/2);outer.scale.set(k,1,k);outer.position.set(W/2,-3,W/2);}
groundMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,GU);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;')
    .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uT,GW;uniform sampler2D gMask;'+GNOISE)
  .replace('#include <map_fragment>',`
    vec2 wp=vW.xz;vec2 guv=clamp(vec2(wp.x/GW,1.-wp.y/GW),.0005,.9995);
    vec3 tint=texture2D(map,guv).rgb;vec3 M=texture2D(gMask,guv).rgb;
    float pxw=length(fwidth(wp)),fF=clamp(1.6-pxw*1.3,0.,1.),fM=clamp(2.2-pxw*.3,0.,1.);
    float grass=M.r,wat=M.g,path=M.b,pave=clamp(1.-grass-wat-path,0.,1.);
    // lawn: patchy natural greens, dry spots, individual blade speckle, faint mowing stripes
    vec3 gc=vec3(0.),pc=vec3(0.),sc=vec3(0.),wc=vec3(0.);
    if(grass>.002){float n1=fbm(wp*.018),n2=fbm(wp*.085+7.3),gb=h21(floor(wp*2.4));
    gc=mix(vec3(.085,.17,.035),vec3(.19,.29,.07),n1);
    gc=mix(gc,vec3(.29,.30,.12),smoothstep(.58,.8,n2)*.6);
    gc*=1.+(gb-.5)*.42*fF;gc*=1.+.045*sign(sin(wp.x*.075+n1*2.))*fM;}
    // paving: slabs with joints, slab-to-slab tone, grime and grain
    if(pave>.002){vec2 tu=wp/8.;vec2 ti=floor(tu),tf=fract(tu);float ed=min(min(tf.x,1.-tf.x),min(tf.y,1.-tf.y));
    pc=tint*vec3(.66,.66,.64)*(.9+.14*h21(ti))*(.84+.26*fbm(wp*.04+2.));
    pc*=1.+(h21(floor(wp*3.1))-.5)*.16*fF;pc*=1.-(1.-smoothstep(.0,.05,ed))*.32*fM;
    pc*=1.-.18*smoothstep(.6,.85,fbm(wp*.012+4.));}
    // gravel paths and sandy banks
    if(path>.002){sc=tint*vec3(.74,.70,.6)*(.86+.2*fbm(wp*.06));sc*=1.+(h21(floor(wp*3.7))-.5)*.4*fF;}
    // water: deep teal, lighter shallows, drifting foam at the shore
    if(wat>.002){float wv=fbm(wp*.025+vec2(uT*.02,uT*.013));
    wc=mix(vec3(.012,.05,.07),vec3(.03,.1,.12),wv);
    float shore=smoothstep(.98,.55,wat);wc=mix(wc,vec3(.08,.19,.19),shore*.75);
    float foam=smoothstep(.8,.5,wat)*smoothstep(.1,.35,wat)*smoothstep(.42,.72,vn(wp*.22+vec2(uT*.35,-uT*.2)));
    wc=mix(wc,vec3(.62,.68,.68),foam*.55);}
    diffuseColor.rgb=gc*grass+wc*wat+sc*path+pc*pave;
    float wt=smoothstep(.5,.9,wat);`)
  .replace('#include <color_fragment>','')
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(.97,.82,pave),.05,wt);')
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(wt>.01){vec2 q=wp*.05;float t=uT;
      float a=vn(q+vec2(t*.12,0.))+.5*vn(q*2.4-vec2(0.,t*.18)),e=.08;
      float bx=vn(q+vec2(e+t*.12,0.))+.5*vn((q+vec2(e,0.))*2.4-vec2(0.,t*.18));
      float bz=vn(q+vec2(t*.12,e))+.5*vn((q+vec2(0.,e))*2.4-vec2(0.,t*.18));
      vec3 pn=normalize(vec3(-(bx-a)*1.6,1.,-(bz-a)*1.6));normal=normalize(mix(normal,normalize((viewMatrix*vec4(pn,0.)).xyz),wt));}`)
  .replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n#ifdef USE_ENVMAP\nradiance*=1.+1.6*wt;\n#endif');};
groundMat.customProgramCacheKey=()=>'gnd2';groundMat.needsUpdate=true;
outer.material=groundMat;

/* streets: per-surface detail (asphalt aggregate + cracks, concrete grain + stains, worn paint, median grass) */
ROAD_MAT.onBeforeCompile=sh=>{sh.uniforms.uT=SWAY_U;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aSurf;varying float vS;varying vec3 vW;')
    .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vS=aSurf;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vS;varying vec3 vW;'+GNOISE)
  .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 wp=vW.xz;float pxw=length(fwidth(wp)),fF=clamp(1.6-pxw*1.3,0.,1.);float s=floor(vS+.5);vec3 c=diffuseColor.rgb;float rgh=.92;
    if(s<.5){float big=fbm(wp*.011),mid=fbm(wp*.07+3.),g=h21(floor(wp*2.7));
      c*=.82+.34*big;c*=.92+.14*mid;c*=1.+(g-.5)*.34*fF;c+=step(.97,g)*.05*fF;
      float cr=abs(vn(wp*.06)*2.-1.),crk=(1.-smoothstep(.0,.022,cr))*smoothstep(.66,.8,fbm(wp*.018+9.))*step(.45,vn(wp*.4));c*=1.-crk*.32;
      c*=1.-.25*smoothstep(.72,.9,fbm(wp*.03+1.7));rgh=.9-.25*smoothstep(.72,.9,fbm(wp*.03+1.7));}
    else if(s<1.5){c*=.88+.18*fbm(wp*.05);c*=1.+(h21(floor(wp*3.2))-.5)*.15*fF;c*=1.-.14*smoothstep(.6,.82,fbm(wp*.028+5.));}
    else if(s<2.5){c*=1.+(h21(floor(wp*3.4))-.5)*.12*fF;c*=.93+.1*fbm(wp*.08);}
    else if(s<3.5){float w=smoothstep(.5,.85,fbm(wp*.22))*.7+(h21(floor(wp*2.6))-.5)*.35*fF;c=mix(c,vec3(.06,.065,.07),clamp(w,0.,.8));rgh=.7;}
    else if(s<4.5){c=mix(vec3(.085,.17,.035),vec3(.18,.27,.07),fbm(wp*.05));c*=1.+(h21(floor(wp*2.4))-.5)*.4*fF;rgh=.97;}
    else{c*=.9+.2*h21(floor(wp*1.6));rgh=.45;}
    diffuseColor.rgb=c;`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=rgh;');};
ROAD_MAT.customProgramCacheKey=()=>'road2';ROAD_MAT.needsUpdate=true;


function stackifyRows(){const rows=objs.filter(o=>ROWT.has(o.k));if(!rows.length)return;const gone=new Set(rows);objs=objs.filter(o=>!gone.has(o));LOTS=LOTS.filter(L=>!gone.has(L.o));
  for(const o of rows){const st='R_'+o.k,S=STK[st];if(!S)continue;const v=Math.min(o.v,S.pal-1),n=ri(S.n[0],S.n[1]),grp=mkStackT(st,o.x,o.y,o.yaw,n,v);LOTS.push({k:st,st,x:o.x,y:o.y,yaw:o.yaw,n,v,grp});}}
let SKYENV=null;function skyEnv(){if(SKYENV)return SKYENV;const sc=new THREE.Scene(),g=new THREE.SphereGeometry(100,48,24),pa=g.attributes.position,col=[],c=new THREE.Color();
  for(let i=0;i<pa.count;i++){const y=pa.getY(i)/100;if(y>0)c.set('#6fa6d8').lerp(new THREE.Color('#e9f2f8'),Math.pow(1-y,2.6));else c.set('#a9a191').lerp(new THREE.Color('#57524a'),Math.min(1,-y*3));col.push(c.r,c.g,c.b);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));sc.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
  const s=new THREE.Mesh(new THREE.SphereGeometry(7,16,8),new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,2.05,1.85)}));s.position.copy(SUN_DIR).multiplyScalar(80);sc.add(s);
  const pm=new THREE.PMREMGenerator(renderer);SKYENV=pm.fromScene(sc,.03).texture;pm.dispose();return SKYENV;}
if (renderer) scene.environment=skyEnv();
// a gradient sky dome that follows the camera
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 vP;void main(){float y=normalize(vP).y;vec3 c=mix(vec3(.80,.87,.91),vec3(.42,.63,.86),smoothstep(.0,.55,y));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'}));
skyDome.renderOrder=-10;skyDome.frustumCulled=false;scene.add(skyDome);
function newTown(){bgOrbit=null;clearTrucks();genTown();stackifyRows();recordSpots();outer.material.color.set(CITYGEO?CITYGEO.outer||'#5fb6df':'#83c98a');paintGround();buildRoadMesh();buildBridgeMask();if(canvasView)paintRoads(gcv,roadMesh?.geometry,W);buildInstances();startCount=objs.length;startCars=objs.filter(o=>o.moving).length;spawnClk=bldClk=carClk=1;}
function newGame(){
  clearBanners();for(const h of holes)disposeHole(h);clearPopups();pend={pts:0,t:0};tilting.clear();ghosted.clear();for(const g of ghostPool)g.visible=false;
  if(MP.on)withSeed(MP.seed,newTown);else newTown();holes=[];unlocked=new Set();shake=0;roundNews=[];
  if(MP.on){const me=MP.roster.find(r=>r.id===MP.me);player=mkHole(me.name,me.color,false);}
  else player=mkHole(($('name').value||'Me').trim().slice(0,12)||'Me',myColor,false);
  player.realName=player.name;
  player.human=true;player.pid=MP.on?MP.me:'me';player.skin=SAVE.skin;player.trail=SAVE.trail;holes.push(player);
  if(MP.on){for(const r of MP.roster){if(r.id===MP.me)continue;const own=r.bot&&MP.host,h=mkHole(r.name,r.color,own);h.pid=r.id;h.human=!r.bot;h.skin=SKINS[r.skin]?r.skin:'classic';h.trail=TRAILS[r.trail]?r.trail:'none';if(!own){h.net=true;h.buf=[];}holes.push(h);}}
  else{const pool=BOTS.filter(b=>b[1]!==myColor).sort(()=>Math.random()-.5).slice(0,3);
  for(const[n,c]of pool)holes.push(mkHole(n,c,true));}
  // Every phone knows the same starting positions, even before its first network update.
  if(MP.on)withSeed(MP.seed,()=>{for(const r of MP.roster)spawn(holes.find(h=>h.pid===r.id));});
  else for(const h of holes)spawn(h);
  for(const h of holes){wardLook(h);holeMeshes(h);}
  initPhysics();
  UNL=UNLOCKS.filter(u=>objs.some(o=>o.k===u[0]));
  for(const[k]of UNL)if(T[k].r<player.rTo*.92)unlocked.add(k);
  roundLen=winBy==='score'?2400:timeLen;timeLeft=roundLen;raceT=0;state='play';resetStar();introStart();
  ['menu','over'].forEach(i=>$(i).classList.add('hidden'));
  ['topl','timer','board','mute','pause'].forEach(i=>$(i).classList.remove('hidden'));paused=false;$('pausem').classList.add('hidden');
  qualityClock=-2-INTRO;updateHud();last=performance.now();
}
function gameplayCameraTarget(distance){
  const halfWidth=distance*.36*clamp(CW/CH,.45,1.6);
  const near=distance*.33, far=distance*.45;
  return [2*halfWidth<W?clamp(player.x,halfWidth,W-halfWidth):W/2,
    near+far<W?clamp(player.y,far,W-near):W/2];
}
// Ground intersections of the top and bottom screen edges at camera distance 1.
function groundFootprint(pitch,aspect){
  const lens=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  const sin=Math.sin(pitch), tilt=lens*Math.cos(pitch);
  const far=lens/(sin-tilt), near=lens/(sin+tilt);
  return {far,near,halfWidth:aspect*sin*far,nearHalfWidth:aspect*sin*near};
}
function introCameraTarget(D,x,y,foot){
  const half=D*foot.halfWidth, north=D*foot.far, south=D*foot.near;
  return [2*half<W?clamp(x,half,W-half):W/2,
    north+south<W?clamp(y,north,W-south):(W+north-south)/2];
}

// Build the tour backwards from the player so nearby holes follow one another.
const INTRO=10, INTRO_HOLD=.9;
let introT=0, introRoute=[];
function introStart(){
  const pending=holes.filter(h=>h!==player);
  introRoute=[player];
  while(pending.length){
    const next=introRoute[0];
    const distance=h=>Math.hypot(h.x-next.x,h.y-next.y);
    pending.sort((a,b)=>distance(a)-distance(b));
    introRoute.unshift(pending.shift());
  }
  introT=INTRO;
  const wc=$('wardCard'),w=city.ward;wc.classList.toggle('hidden',!w);
  if(w){drawPothole($('wardFace'),w);$('wardKick').textContent='OFFICIAL PROCLAMATION';$('wardTitle').textContent='Alderman '+w.alder+', '+ordinal(w.n)+' Ward:';$('wardName').textContent='WAR ON POTHOLES!';
    $('wardArea').textContent=WAR()?'Patch trucks are coming. Eat '+w.area+' before they fill you in!':w.area;}
  $('msg').classList.add('flyover');
  introMessage();
}
function introMessage(){
  const el=$('msg'), text='Starts in '+Math.ceil(introT);
  if(el.textContent!==text)el.textContent=text;
  el.style.display='block';
}
function placeIntroCamera(){
  const aspect=CW/CH, count=introRoute.length;
  const progress=clamp((INTRO-introT-INTRO_HOLD)/(INTRO-INTRO_HOLD),0,1)*count;
  const leg=Math.min(count-1,Math.floor(progress));
  // Arrive slightly early so each hole is readable before the next glide.
  const glide=THREE.MathUtils.smoothstep(progress-leg,0,.84);
  const opening=leg===0?1-glide:0;
  const landing=leg===count-1?glide:0;
  const mix=THREE.MathUtils.lerp;
  const tourPitch=THREE.MathUtils.degToRad(59);
  const overviewPitch=THREE.MathUtils.degToRad(aspect<1?82:59);
  PITCH=mix(mix(tourPitch,overviewPitch,opening),playPitch,landing);
  // Widen the establishing shot on tall phones. Restore the normal lens by the first stop.
  camera.aspect=mix(aspect,clamp(aspect,.68,1.45),opening);
  const foot=groundFootprint(PITCH,camera.aspect);
  const fit=(W-2)/Math.max(2*foot.halfWidth,foot.far+foot.near);
  const overviewD=fit*.97, followD=targetD(player.rTo);
  const visitD=Math.max(followD*1.55,W*.25);
  const from=leg===0?{x:W/2,y:(W+overviewD*(foot.far-foot.near))/2}:introRoute[leg-1];
  const to=introRoute[leg];
  const x=mix(from.x,to.x,glide), y=mix(from.y,to.y,glide);
  // At the near corners the ground trapezoid is narrower. Move closer so the hole stays in shot.
  const sideRoom=Math.min(x,W-x)/(foot.halfWidth-.84*foot.nearHalfWidth);
  const travel=Math.hypot(to.x-from.x,to.y-from.y);
  const lift=4*glide*(1-glide)*travel*.27;
  cam.D=Math.min(fit,Math.max(1,sideRoom),mix(mix(visitD,overviewD,opening),followD,landing)+lift);
  [cam.x,cam.y]=introCameraTarget(cam.D,x,y,foot);
}
function introStep(dt,elapsed){
  introT=Math.max(0,introT-elapsed);
  for(const h of holes)if(h.net&&h.buf.length)netHole(h,dt);
  if(MP.on)mpTick(dt);
  if(introT>0)introMessage();
  else{$('wardCard').classList.add('hidden');
    cam.D=targetD(player.rTo);
    [cam.x,cam.y]=gameplayCameraTarget(cam.D);
    showMsg('GO!',.8);updateHud();
  }
}
function targetD(r){const aspect=CW/CH,base=(212+5.5*r)*(aspect<1?1.08:1.45);return Math.max(base,2.2*r/(.344*Math.min(1,aspect)));}   // mouth (with its lips) stays well inside the screen
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('show');toastT=2.2;}
function showMsg(t,s){const e=$('msg');e.classList.remove('flyover');e.textContent=t;e.style.display='block';msgT=s;}
function rank(){return holes.slice().sort((a,b)=>b.score-a.score);}
function esc(s){return s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);}
function endGame(){
  if(MP.on&&MP.host)mpSend({t:'end',sc:holes.map(h=>[h.pid,h.score])});
  state='over';clearBanners();resetStar();const rk=rank(),pos=patchedOut?rk.length:rk.indexOf(player)+1;
  const medal=['1st','2nd','3rd'];
  $('place').textContent=patchedOut?'PATCHED!':pos===1?'You WON!':'You got '+(medal[pos-1]||pos+'th')+'!';
  let best=0;try{best=+localStorage.getItem('gobblePhysBest')||0;if(PMUL!==1)best=1e9;else if(player.score>best){localStorage.setItem('gobblePhysBest',player.score);cloudDirty();}}catch(e){}
  Cloud.score({city:cityId,score:player.score,place:pos,players:holes.length,mode,boost:PMUL,friends:MP.on,name:player.realName||player.name,secs:Math.round(raceT)}).then(()=>showChamp());
  const rt=Math.round(raceT),rts=Math.floor(rt/60)+':'+String(rt%60).padStart(2,'0');
  $('overSub').textContent=winBy==='score'?(rk[0]===player?'You reached '+goal+' pts in '+rts+'!':esc(rk[0].name)+' reached '+goal+' first ('+rts+') · you had '+player.score):player.score>best&&best>0?'New best score: '+player.score+'!':'Your score: '+player.score+' pts';
  // single player: winning a city unlocks the next one
  let unl=null;const nb=$('nextCity');nb.classList.add('hidden');
  if(!MP.on&&pos===1){unl=beatCity(cityId);const O=ORD(cityId),nx=O[O.indexOf(cityId)+1];
    if(unl)$('overSub').textContent=CITIES[unl].name+' is unlocked!';
    if(nx){nb.textContent=(O===WARD_ORDER?'NEXT: ':'NEXT CITY: ')+CITIES[nx].name.toUpperCase();nb.dataset.v=nx;nb.classList.remove('hidden');}}
  else if(!MP.on&&!beaten.has(cityId))$('overSub').textContent+=' · Finish 1st to unlock the next city';
  if(patchedOut)$('overSub').textContent='Alderman '+city.ward.alder.split(' ').slice(1).join(' ')+"'s crew filled you in! Dodge the orange trucks, or grow big enough to eat them.";
  const rw=rewardsEnd(pos,rk),st=rw.stars?'<div class="rwstars">'+[1,2,3].map(i=>i<=rw.stars?'★':'☆').join('')+'</div>':'';
  $('rewardsBox').innerHTML=st+'<div class="rwcoins"><span class="coin"></span>+'+rw.earn+' coins <small>(you have '+SAVE.coins+')</small></div>'+roundNews.map(n=>'<div class="rwnews">'+esc(n)+'</div>').join('');
  $('results').innerHTML=rk.map((h,i)=>`<div class="${h===player?'me':''}"><span>${i+1}. <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${h.color}"></span> ${esc(h.name)}</span><span>${h.score}</span></div>`).join('');
  mpOverButtons();$('over').classList.remove('hidden');['topl','timer','board','pause'].forEach(i=>$(i).classList.add('hidden'));
  for(const h of holes)if(h.m)h.m.el.style.display='none';
  chime();
  if(skinQ.length)setTimeout(skinPopNext,1200);
}
function updateHud(){
  {const c=$('calls');if(c){const on=WAR()&&state==='play';c.classList.toggle('hidden',!on);if(on){c.querySelector('b').style.width=Math.round(100*Math.min(1,CALLS/CALL_MAX))+'%';c.querySelector('em').textContent=['QUIET','BUSY','ANGRY','FURIOUS'][CALL_STAGE];}}}
  const m=Math.max(0,Math.ceil(timeLeft)),t=$('timer');if(winBy==='score'){const lead=Math.max(...holes.map(h=>h.score));t.textContent=Math.min(player.score,goal)+' / '+goal;t.classList.toggle('low',lead>=goal*.85&&rank()[0]!==player);}
  else{t.textContent=Math.floor(m/60)+':'+String(m%60).padStart(2,'0');t.classList.toggle('low',m<=10);}
  $('lvl').textContent='Level '+player.lvl;$('score').textContent=player.score+' pts';
  const rk=rank();let html='';rk.slice(0,6).forEach((h,i)=>{html+=`<div class="${h===player?'me':''}"><span><span class="dot" style="background:${h.color}"></span>${i===0?'<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18l-1-10 5.5 4L12 5l4.5 7L22 8l-1 10z" fill="#ffd23f" stroke="#1d2450" stroke-width="2" stroke-linejoin="round"/></svg>':''}${esc(h.name)}</span><span>${h.score}</span></div>`;});
  $('board').innerHTML=html;
}

/* ---------- popups (DOM) ---------- */
function addPopup(x,y,txt,col,big){if(popups.length>14&&!big)return;
  if(big&&big.x!==undefined){for(const p of popups)if(p.h===big)p.t=1;}const el=document.createElement('div');el.className='pop'+(big?' big':'');el.textContent=txt;el.style.color=col||'#fff';
  $('labels').appendChild(el);popups.push({x,y,t:0,el,h:big&&big.x!==undefined?big:null});}
function clearPopups(){for(const p of popups)p.el.remove();popups=[];}

/* ================= AI ================= */
function think(b){
  let fx=0,fy=0,bestT=null,bestS=0;
  if(b.starT>0){let bt=null,bd=1e9;for(const h of holes){if(h===b||!h.alive||h.starT>0||(mode==='easy'&&h.human))continue;const d=Math.hypot(h.x-b.x,h.y-b.y);if(d<bd&&d<1100){bd=d;bt=h;}}if(bt){b.target=bt;return;}}
  for(const h of holes){if(h===b||!h.alive)continue;const dx=h.x-b.x,dy=h.y-b.y,d=Math.hypot(dx,dy)||1;
    if(!(b.starT>0)&&((h.r>b.r*1.15&&d<h.r+230)||(h.starT>0&&d<h.r+420))){fx-=dx/d*(h.r+230-d);fy-=dy/d*(h.r+230-d);}
    else if(b.r>h.r*1.15&&!(h.starT>0)&&d<340&&!(mode==='easy'&&h.human)){const s=(30+h.r)/(d+40);if(s>bestS){bestS=s;bestT=h;}}}
  if(fx||fy){const m=Math.hypot(fx,fy);b.dx=fx/m;b.dy=fy/m;b.target=null;return;}
  if(STAR&&STAR.age>(mode==='easy'?5:2)){const d=Math.hypot(STAR.x-b.x,STAR.y-b.y);if(d<1300&&Math.random()<(mode==='easy'?.6:.9)){b.target={x:STAR.x,y:STAR.y};return;}}
  if(bestT&&Math.random()<(mode==='easy'?.6:.85)){b.target=bestT;return;}
  // head for the richest nearby patch of food it can actually swallow (value-weighted centroid of a grid cell)
  const lim=b.rTo*.9,cs=Math.max(44,b.r*1.7),cells=new Map(),b5=BIG5(),b11=BIG11(),b15=BIG15(),b20=BIG20(),b8=BIG8(),b13=BIG13(),b21=BIG21(),b16=BIG16();
  for(const o of objs){if(o.eaten||o.gone||o.fall||o.r>=lim)continue;const v=o.pts+(o.r>=b5?1:0)+(o.r>=b11?1:0)+(o.r>=b15?1:0)+(o.r>=b20?4:0)+(o.r>=b8?1:0)+(o.r>=b13?2:0)+(o.r>=b5?1:0)+(o.r>=b21?5:0)+(o.r>=b16?1:0),key=Math.floor(o.x/cs)*4096+Math.floor(o.y/cs);
    let c=cells.get(key);if(!c){c={v:0,x:0,y:0};cells.set(key,c);}c.v+=v;c.x+=o.x*v;c.y+=o.y*v;}
  let bc=null,bs=0;for(const c of cells.values()){const x=c.x/c.v,y=c.y/c.v,d=Math.hypot(x-b.x,y-b.y),s=c.v/(d+cs*1.5);if(s>bs){bs=s;bc={x,y};}}
  if(bc&&Math.random()<(mode==='easy'?.7:.97)){b.target=bc;return;}
  b.target=null;if(Math.hypot(b.wx-b.x,b.wy-b.y)<60||!b.wx||Math.random()<.15){const p=randRoadPt()||[rnd(100,W-100),rnd(100,W-100)];b.wx=clamp(p[0],100,W-100);b.wy=clamp(p[1],100,W-100);}
  const dx=b.wx-b.x,dy=b.wy-b.y,m=Math.hypot(dx,dy)||1;b.dx=dx/m;b.dy=dy/m;
}

/* ================= spawning during the round ================= */
const SPAWN_SMALL={plaza:['person','person','person','pigeon','flower','bench','trash'],mall:['person','person','person','pigeon','tree'],
  times:['person','person','person','person','pigeon','cart'],temple:['person','person','sakura','flower'],park:['person','person','duck','ball','bush','tree','bench','flower','dog','picnic','cart','swings','slide'],houses:['person','cat','dog','bike','bush','tree'],
  rows:['person','person','cat','bike','bush','tree'],shops:['person','person','person','pigeon','trash','bike','bench'],
  downtown:['person','person','person','pigeon','trash','bike','bench'],fun:['person','person','ball','pigeon','cart','flower','picnic'],civic:['person','person','ball','bike','dog','tree','picnic','flower']};
const SPAWN_BLD={houses:['house','house','rowrow','apartment'],rows:['rowrow','rowrow','house'],shops:['shop','diner','gas'],downtown:['office','tower','apartment','shop']};
let spawnClk=0,bldClk=0,carClk=0,startCount=0,startCars=0;
// a section is several floors fused into one piece (the building comes apart in chunks, not floor by floor)
const YARG={box:5,cyl:5,ball:3,add:3,plane:4};
function chunkKind(parts){const ck='c:'+parts.join('+');if(T[ck])return ck;let w=0,d=0,h=0;for(const k of parts){w=Math.max(w,T[k].w);d=Math.max(d,T[k].d);h+=T[k].h;}
  T[ck]={w,d,h,pts:1,k:ck,r:Math.hypot(w,d)/2*.75};VARIANTS[ck]=VARIANTS[parts[0]]||1;
  BUILD[ck]=(p,v)=>{let off=0;for(const k of parts){const o=off,px=new Proxy(p,{get:(t,nm)=>{const f=t[nm];if(typeof f!=='function')return f;const i=YARG[nm];
      return(...a)=>{if(i!==undefined){while(a.length<=i)a.push(undefined);a[i]=(a[i]||0)+o;}return f.apply(t,a);};}});BUILD[k](px,v);off+=T[k].h;}};
  return ck;}
function mkStackT(st,x,y,yaw,n,v,spawn){const S=STK[st];if(!S)return[];const g=[];let z=0;
  const fl=[];for(let i=0;i<n;i++){const f=S.f;fl.push(S.step?f[i<n*.4?0:i<n*.75?1:2]:f.length===1?f[0]:i===0?f[0]:i===n-1?f[2]:f[1]);}
  const C=S.c||3,secs=[];for(let i=0;i<fl.length;){let m=Math.min(C,fl.length-i);if(fl.length-i-m===1&&m>1)m--;secs.push(fl.slice(i,i+m));i+=m;}
  for(const sec of secs){const k=sec.length===1?sec[0]:chunkKind(sec),h=T[k].h,j=S.jit?rnd(-.12,.12)*(S.jit===2?.3:1):0,yw=yaw+j;
    _qy.setFromAxisAngle(_up,yw);const ox=S.jit?rnd(-2.5,2.5):0,oz=S.jit?rnd(-2.5,2.5):0,vv=S.f.length===1?ri(0,S.pal-1):v;
    const ex={yaw:yw,v:vv,pose:{x:x+ox,y:z+h/2+.02,z:y+oz,q:{x:_qy.x,y:_qy.y,z:_qy.z,w:_qy.w}},stk:1,gh:z+h};const o=spawn?spawnObj(k,x+ox,y+oz,ex):mk(k,x+ox,y+oz,ex);if(o){aabb(o);o.pts=1;g.push(o);}z+=h;}
  for(const o of g)o.grp=g;return g;}
function putStack(st,x,y,yaw){const S=STK[st],n=ri(S.n[0],S.n[1]),v=ri(0,S.pal-1),grp=mkStackT(st,x,y,yaw,n,v);LOTS.push({k:st,st,x,y,yaw,n,v,grp});return grp[0];}
function mkStack(x,y,yaw,n,v,spawn){return mkStackT('S_office',x,y,yaw,n,v,spawn);}
function mkStackOld(x,y,yaw,n,v,spawn){const g=[];_qy.setFromAxisAngle(_up,yaw);const q={x:_qy.x,y:_qy.y,z:_qy.z,w:_qy.w};
  for(let i=0;i<n;i++){const k=i===0?'flrbase':i===n-1?'flrtop':'flr',ex={yaw,v,pose:{x,y:i*14+7.02,z:y,q},stk:1,gh:i*14+14};const o=spawn?spawnObj(k,x,y,ex):mk(k,x,y,ex);if(o){aabb(o);g.push(o);}}
  for(const o of g)o.grp=g;return g;}
function spawnObj(k,x,y,extra){let ms=(meshByKind.get(k)||[]).filter(m=>m.count<m.cap);if(!ms.length)return null;
  if(extra&&extra.v!==undefined&&ms.some(m=>m.v===extra.v))ms=ms.filter(m=>m.v===extra.v);const im=pick(ms);const o=mk(k,x,y,Object.assign({v:im.v},extra||{}));o.im=im;o.ii=im.count;im.slots[o.ii]=o;im.count++;o.spawnT=0;setInst(o);return o;}
let spawnedCount=0;
function overlaps(o,x,y,w,d){return Math.abs(o.x-x)<(o.w+w)/2+4&&Math.abs(o.y-y)<(o.d+d)/2+4;}
function clearSpot(x,y,w,d,ignoreSmall){if(x-w/2<0||y-d/2<0||x+w/2>W||y+d/2>W)return false;
  if(CITYGEO&&(!isLand(x,y)||roadDist(x,y)<Math.max(w,d)/2+1))return false;
  for(const h of holes)if(h.alive&&Math.hypot(h.x-x,h.y-y)<h.r+Math.max(w,d)/2+40)return false;
  for(const o of objs)if(!o.fall&&!(ignoreSmall&&o.r<15&&!o.moving)&&overlaps(o,x,y,w,d))return false;return true;}
function clearClutter(x,y,w,d){let n=0;for(const o of objs)if(!o.body&&!o.gone&&o.r<15&&!o.moving&&overlaps(o,x,y,w,d)){o.gone=true;removeInst(o);n++;}
  if(n)objs=objs.filter(o=>!o.gone);}
function spawnSmall(){if(SPOTS.length){respawnSpot();return;}const b=pick(blocks);if(!b)return;const pool=SPAWN_SMALL[b.type];if(!pool)return;const k=pick(pool),t=T[k],S=b.s||BLOCK,m=b.s?4:16;
  const x0=b.x+m,y0=b.y+m,x1=b.x+S-m,y1=b.y+S-m;
  for(let i=0;i<6;i++){const x=rnd(x0+t.w/2,x1-t.w/2),y=rnd(y0+t.d/2,y1-t.d/2);if(!clearSpot(x,y,t.w,t.d))continue;
    spawnObj(k,x,y,WSPD[k]?{wb:b.s?[x-30,y-30,x+30,y+30]:[x0,y0,x1,y1],moveT:0}:null);spawnedCount++;return;}}
function spawnBuilding(){if(CITYGEO||(LOTS.length&&Math.random()<.4)){spawnLot();return;}const bs=blocks.filter(b=>SPAWN_BLD[b.type]);if(!bs.length)return;const b=pick(bs),k=pick(SPAWN_BLD[b.type]);
  const x0=b.x+16,y0=b.y+16,cs=(BLOCK-32)/2;
  for(const[ci,cj]of[[0,0],[1,0],[0,1],[1,1]].sort(()=>Math.random()-.5)){const cx=x0+(ci+.5)*cs,cy=y0+(cj+.5)*cs;
    if(k==='rowrow'){if(!clearSpot(cx,cy,27*5,46,true))continue;clearClutter(cx,cy,27*5,46);const v=ri(0,7);for(let n=0;n<5;n++){const x=cx-54+n*27,m=ri(5,8);LOTS.push({k:'R_rowhouse',st:'R_rowhouse',x,y:cy,yaw:0,n:m,v,grp:mkStackT('R_rowhouse',x,cy,0,m,v,true)});spawnedCount+=m;}return;}
    if(clearSpot(cx,cy,T[k].w,T[k].d,true)){clearClutter(cx,cy,T[k].w,T[k].d);if(spawnObj(k,cx,cy))spawnedCount++;return;}}}
function spawnLot(){if(!LOTS.length)return;const f=1-timeLeft/roundLen,cand=[];for(let i=0;i<40;i++){const L=pick(LOTS);if(L.grp?L.grp.every(o=>o.gone):(!L.o||L.o.gone))cand.push(L);}
  let tw=0;const ws=cand.map(L=>{const w=Math.pow(T[L.k].r,.6+1.6*f);tw+=w;return w;});
  for(let k=0;k<4&&cand.length;k++){let q=Math.random()*tw,j=0;while(j<cand.length-1&&(q-=ws[j])>0)j++;const L=cand[j];const t=T[L.k];
    if(holes.some(h=>h.alive&&Math.hypot(h.x-L.x,h.y-L.y)<h.r+Math.max(t.w,t.d)/2+40))continue;
    if(objs.some(o=>!o.fall&&!o.gone&&(o.r>=15||o.moving)&&Math.hypot(o.x-L.x,o.y-L.y)<Math.min(t.w,t.d)/2))continue;
    const c=Math.abs(Math.cos(L.yaw)),sn=Math.abs(Math.sin(L.yaw));clearClutter(L.x,L.y,c*t.w+sn*t.d,sn*t.w+c*t.d);
    if(L.grp){L.grp=mkStackT(L.st||'S_office',L.x,L.y,L.yaw,L.n,L.v,true);spawnedCount+=L.n;return;}
    const o=spawnObj(L.k,L.x,L.y,{yaw:L.yaw});if(o){aabb(o);L.o=o;spawnedCount++;}return;}}
function spawnCar(){const i=randEdge();if(i<0)return;const E=RG.edges[i];if(E.len<40)return;
  const dir=Math.random()<.5?1:-1,t=rnd(0,E.len),A=RG.nodes[E.a],s=dir>0?t:E.len-t,x=A.x+E.ux*s,y=A.y+E.uy*s;
  for(const o of objs)if(o.moving&&Math.abs(o.x-x)<90&&Math.abs(o.y-y)<90)return;
  for(const h of holes)if(h.alive&&Math.hypot(h.x-x,h.y-y)<h.r+90)return;
  const o=spawnObj(carKind(),x,y,{moving:true,road:{e:i,dir,t,lane:ri(0,1),sp:rnd(45,85)}});if(o){carPose(o,0);setInst(o);spawnedCount++;}}
function runSpawner(dt){const f=1-timeLeft/roundLen;
  // more and more appears as the round goes on
  spawnClk-=dt;while(spawnClk<=0){spawnClk+=1/(4+14*f);if(objs.length<startCount*1.1)spawnSmall();}
  carClk-=dt;while(carClk<=0){carClk+=.25;if(objs.filter(o=>o.moving).length<startCars)spawnCar();}
  bldClk-=dt;while(bldClk<=0){bldClk+=Math.max(.6,2.6-2.2*f);if(f>.1)spawnBuilding();}}

/* ================= physics (Rapier) =================
   Only things near a mouth are simulated. Each mouth carries a ring-shaped piece of
   ground with a real opening in it; things too big to fit also hit a "lid" a little
   way down, so they wedge and tip instead of falling through.               */
const GRAV=-260,PSTEP=1/60,MAX_ACTIVE=200,RING_OUT=460;
let world=null,pAcc=0;const active=new Set();
const G_OBJ=1,grp=(mem,f)=>((mem&0xffff)<<16)|(f&0xffff),ringBit=i=>1<<(1+i),lidBit=i=>1<<(7+i);
const lidDepth=h=>clamp(h.r*.45,6,70);
// if the physics engine ever trips over itself, start a fresh physics world instead of freezing the game
let physDead=false;function physReset(){try{for(const o of active){o.body=null;o.col=null;if(o.eaten){o.gone=true;removeInst(o);}}objs=objs.filter(o=>!o.gone);world=null;initPhysics();}catch(e){physDead=true;}}
function initPhysics(){if(world)try{world.free();}catch(e){}world=new RAPIER.World({x:0,y:GRAV,z:0});world.timestep=PSTEP;active.clear();pAcc=0;
  holes.forEach((h,i)=>{h.idx=i;h.pb=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(h.x,0,h.y));h.pcols=[];buildRing(h);});}
function buildRing(h){for(const c of h.pcols)world.removeCollider(c,false);h.pcols=[];
  // ground around a mouth: a sloped lip (things resting on it lean and slide in), then flat ground
  const N=28,TH=14,r=h.r*1.18,wf=Math.max(10,h.r*.45),Rf=r+wf,sd=wf*.6,R1=r+RING_OUT,gs=grp(ringBit(h.idx),G_OBJ);
  const wedge=(Ra,ya,Rb,yb,a0,a1)=>{const c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);
    return new Float32Array([Ra*c0,ya,Ra*s0,Ra*c1,ya,Ra*s1,Rb*c0,yb,Rb*s0,Rb*c1,yb,Rb*s1,Ra*c0,ya-TH,Ra*s0,Ra*c1,ya-TH,Ra*s1,Rb*c0,yb-TH,Rb*s0,Rb*c1,yb-TH,Rb*s1]);};
  for(let k=0;k<N;k++){const a0=k/N*TAU,a1=(k+1)/N*TAU;
    h.pcols.push(world.createCollider(RAPIER.ColliderDesc.convexHull(wedge(r,-sd,Rf,0,a0,a1)).setFriction(.2).setCollisionGroups(gs),h.pb));
    h.pcols.push(world.createCollider(RAPIER.ColliderDesc.convexHull(wedge(Rf,0,R1,0,a0,a1)).setFriction(.9).setCollisionGroups(gs),h.pb));}
  const ld=lidDepth(h);
  h.pcols.push(world.createCollider(RAPIER.ColliderDesc.cylinder(4,h.r*1.22).setTranslation(0,-ld-4,0).setFriction(.9).setCollisionGroups(grp(lidBit(h.idx),G_OBJ)),h.pb));
  h.pR=h.r;}
const SLIM_K=new Set(['tree','sakura','palm','pine']);
const tooBig=(o,h)=>o.r>=h.rTo*.92;
// lowest corner of an object's box (world y)
function lowestY(o,t,q){const m10=2*(q.x*q.y+q.w*q.z),m11=1-2*(q.x*q.x+q.z*q.z),m12=2*(q.y*q.z-q.w*q.x);
  return t.y-(Math.abs(m10)*o.t.w/2+Math.abs(m11)*o.h/2+Math.abs(m12)*o.t.d/2);}
// is any part of it over some mouth's opening or sloped lip?
function overAnyMouth(o,t){for(const h of holes){if(!h.alive)continue;const lip=h.r*1.18+Math.max(10,h.r*.45);
  if(Math.hypot(t.x-h.x,t.z-h.y)<lip+o.r/.75)return true;}return false;}
const groupsFor=(o,h)=>grp(G_OBJ,G_OBJ|ringBit(h.idx)|(tooBig(o,h)?lidBit(h.idx):0));
function restPose(o){if(o.pose)return o.pose;_qy.setFromAxisAngle(_up,objYaw(o));return{x:o.x,y:o.h/2,z:o.y,q:{x:_qy.x,y:_qy.y,z:_qy.z,w:_qy.w}};}
window.__dbg={act:0,eat:0,reset:0,deact:0,stuck:0};
function activate(o,h){__dbg.act++;const p=restPose(o);
  const bd=RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(p.q).setLinearDamping(.15).setAngularDamping(.6).setCanSleep(true);
  if(o.r<9)bd.setCcdEnabled(true);
  if(o.moving||o.wb)bd.setLinvel(o.vx||0,0,o.vy||0);
  o.body=world.createRigidBody(bd);
  const _sl=SLIM_K.has(o.k)?.32:1;o.col=world.createCollider(RAPIER.ColliderDesc.cuboid(o.t.w/2*_sl,o.h/2,o.t.d/2*_sl).setDensity(o.r>30?.5:1).setFriction(.75).setRestitution(.08).setCollisionGroups(groupsFor(o,h)),o.body);
  o.hole=h;o.big=tooBig(o,h);active.add(o);
  if(o.moving){if(o.sail){o.sailP=o.sail;o.sail=null;}else o.lane=1;o.moving=false;}
  if(o.walk)o.walk=null;
  if(o.wb){o.wander=o.wb;o.wb=null;}}
function deactivate(o){__dbg.deact++;const t=o.body.translation(),q=o.body.rotation();world.removeRigidBody(o.body);o.body=null;o.col=null;active.delete(o);
  o.x=t.x;o.y=t.z;const up=1-2*(q.x*q.x+q.z*q.z);
  if(o.sailP||(up>.97&&t.y>-1&&t.y<o.h/2+1.5)){o.pose=null;o.yaw=2*Math.atan2(q.y,q.w);
    if(o.sailP){o.sail=o.sailP;o.sailP=null;o.moving=true;resyncSail(o);}
    else if(o.lane){if(resumeRoad(o))o.moving=true;}
    else if(o.wander){o.wb=o.wander;o.vx=o.vy=0;o.moveT=rnd(.5,1.5);}}
  else{o.pose={x:t.x,y:Math.max(t.y,.5),z:t.z,q:{x:q.x,y:q.y,z:q.z,w:q.w}};}
  setInst(o);}
const BIG16=()=>.92*lvR(15),BIG21=()=>.92*lvR(20),BIG8=()=>.92*lvR(7),BIG13=()=>.92*lvR(12),BIG5=()=>.92*lvR(4),BIG11=()=>.92*lvR(10),BIG15=()=>.92*lvR(14),BIG20=()=>.92*lvR(19);   // too big for a level-10 / level-14 hole => level 11+ / 15+ item
function creditEat(o,h){__dbg.eat++;CALLS++;if(h.net){h.chomp=Math.min(1,h.chomp+.45);return;}const pv=Math.round(PMUL*(o.pts+(o.r>=BIG5()?1:0)+(o.r>=BIG11()?1:0)+(o.r>=BIG15()?1:0)+(o.r>=BIG20()?4:0)+(o.r>=BIG8()?1:0)+(o.r>=BIG13()?2:0)+(o.r>=BIG5()?1:0)+(o.r>=BIG21()?5:0)+(o.r>=BIG16()?1:0)));h.score+=pv;h.chomp=Math.min(1,h.chomp+(o.r>h.r*.25?1:.45));grow(h,pv);
  if(h===player){sfx(o.r);rewardsEat(o,h);if(!pend.pts)pend.t=.4;pend.pts+=pv;if(o.r>30){buzz(25);shake=Math.min(8,o.r*.07);}}}
function nearestHole(o){let best=null,bd=1e9;for(const h of holes){if(!h.alive)continue;const d=Math.hypot(h.x-o.x,h.y-o.y)-h.r;if(d<bd){bd=d;best=h;}}return[best,bd];}
function stepPhysics(dt){
  // move each mouth's ring of ground (teleport: no dragging of things sitting on it)
  for(const h of holes){if(!h.pb)continue;
    if(Math.abs(h.r-h.pR)>h.pR*.03)buildRing(h);
    h.pb.setTranslation({x:h.x,y:h.alive?0:-50000,z:h.y},true);}
  // wake up things a mouth has reached
  for(const h of holes){if(!h.alive)continue;const reach=h.r+30,tiny=h.rTo*.2;
    for(const o of objs){if(o.body||o.gone||o.fall||o.spawnT<1)continue;const rr=reach+o.r;
      const dx=o.x-h.x,dy=o.y-h.y;if(dx>rr||dx<-rr||dy>rr||dy<-rr)continue;const d2=dx*dx+dy*dy;if(d2>rr*rr)continue;
      if(o.r<tiny){const m=h.r*1.1-o.r*.4;if(d2<m*m){o.pose=null;o.eaten=true;startFall(o,h);creditEat(o,h);}continue;}
      if(active.size<MAX_ACTIVE)activate(o,h);}}
  let anyFell=false;
  for(const o of objs)if(o.fall){o.fall.t+=dt/o.fall.dur;if(o.fall.t>=1){o.gone=true;anyFell=true;removeInst(o);}}
  if(anyFell)objs=objs.filter(o=>!o.gone);
  // the ground under a sleeping body can move away (the mouth slid under it): keep those awake
  for(const o of active){if(o.eaten||!o.body.isSleeping())continue;const h=o.hole;if(!h.alive)continue;
    const d=Math.hypot(o.x-h.x,o.y-h.y);if(d<h.r+o.r+8)o.body.wakeUp();}
  if(physDead)return;
  pAcc+=dt;let n=0;try{while(pAcc>=PSTEP&&n<3){for(const o of active){const t=o.body.translation(),r=o.body.rotation(),q=o.pp||(o.pp=[0,0,0,0,0,0,1]);q[0]=t.x;q[1]=t.y;q[2]=t.z;q[3]=r.x;q[4]=r.y;q[5]=r.z;q[6]=r.w;}
    applySuck();world.step();pAcc-=PSTEP;n++;}PALPHA=clamp(pAcc/PSTEP,0,1);}catch(e){console.warn('physics reset',e);physReset();return;}if(n===3)pAcc=0;
  let anyGone=false;
  for(const o of active){const t=o.body.translation();o.x=t.x;o.y=t.z;
    if(o.eaten){o.eatT+=dt;if(o.eatT>1.1||t.y<-700){world.removeRigidBody(o.body);o.body=null;active.delete(o);o.gone=true;removeInst(o);anyGone=true;}continue;}
    let h=o.hole;
    if(!h.alive){if(t.y<-2){o.eaten=true;o.eatT=0;o.col.setCollisionGroups(grp(G_OBJ,0));}else deactivate(o);continue;}
    // switch to a closer mouth while still standing on the ground
    const[nh,nd]=nearestHole(o);
    if(nh&&nh!==h&&t.y>o.h*.3&&nd<Math.hypot(h.x-o.x,h.y-o.y)-h.r-4){o.hole=h=nh;o.big=tooBig(o,h);o.col.setCollisionGroups(groupsFor(o,h));}
    const big=tooBig(o,h);if(big!==o.big){o.big=big;o.col.setCollisionGroups(groupsFor(o,h));}
    const q=o.body.rotation(),low=lowestY(o,t,q);
    // left behind partly underground (the mouth moved away): ease it back up onto the street
    if(low<-.8&&!overAnyMouth(o,t)&&nd>o.r+70){o.body.setTranslation({x:t.x,y:o.h/2,z:t.z},true);o.body.setLinvel({x:0,y:0,z:0},true);o.body.setAngvel({x:0,y:0,z:0},true);deactivate(o);continue;}
    if(low<-.8&&!overAnyMouth(o,t)){o.body.setTranslation({x:t.x,y:t.y+Math.min(-low,1.5-low*.3),z:t.z},true);
      const v=o.body.linvel();o.body.setLinvel({x:v.x*.8,y:Math.max(0,v.y),z:v.z*.8},true);continue;}
    // something that fits but is jammed in the opening or on the lip: let it drop
    if(!big){const dc=Math.hypot(t.x-h.x,t.z-h.y);
      if(dc<h.r*1.2&&low<-1&&o.body.linvel().y>-8){o.stuckT=(o.stuckT||0)+dt;if(o.stuckT>.6){o.col.setCollisionGroups(grp(G_OBJ,0));o.stuckT=0;}}
      else o.stuckT=0;}
    // fell below the ground: inside a mouth = eaten; outside one = put it back
    if(!big&&t.y<-(o.h*.5)-3){
      if(Math.hypot(t.x-h.x,t.z-h.y)<h.r*1.25+o.r){o.eaten=true;o.eatT=0;o.col.setCollisionGroups(grp(G_OBJ,0));creditEat(o,h);}
      else{__dbg.reset++;(__dbg.rl=__dbg.rl||[]).length<6&&__dbg.rl.push([o.k,h.name,Math.hypot(t.x-h.x,t.z-h.y).toFixed(1),h.r.toFixed(1),t.y.toFixed(1)]);o.body.setTranslation({x:t.x,y:o.h/2+1,z:t.z},true);o.body.setLinvel({x:0,y:0,z:0},true);o.body.setAngvel({x:0,y:0,z:0},true);}
      continue;}
    // fall back asleep once every mouth has moved on
    if(nd>o.r+70&&t.y>-2&&low>-.8){const v=o.body.linvel(),w=o.body.angvel();
      if(o.body.isSleeping()||(v.x*v.x+v.y*v.y+v.z*v.z<9&&w.x*w.x+w.y*w.y+w.z*w.z<.4))deactivate(o);}}
  if(anyGone)objs=objs.filter(o=>!o.gone);
}
// The mouth "sucks": things overlapping it are pushed down at the edge nearest the
// mouth (so they tip in) and things that fit are also drawn toward the middle.
const _imp={x:0,y:0,z:0},_pt={x:0,y:0,z:0};
function applySuck(){for(const o of active){if(o.eaten)continue;const h=o.hole;if(!h.alive)continue;
  const t=o.body.translation(),dx=h.x-t.x,dz=h.y-t.z,d=Math.hypot(dx,dz)||.01;
  const e=clamp((h.r+o.r*.5-d)/(o.r+h.r*.5),0,1);if(e<=0)continue;
  const ux=dx/d,uz=dz/d,m=o.body.mass(),reach=Math.min(d,o.r*.75);
  _pt.x=t.x+ux*reach;_pt.y=t.y-o.h*.4;_pt.z=t.z+uz*reach;
  const down=(o.big?200:300)*e*m*PSTEP,side=o.big?0:150*e*m*PSTEP;
  _imp.x=ux*side;_imp.y=-down;_imp.z=uz*side;o.body.applyImpulseAtPoint(_imp,_pt,true);}}
function holeDied(b){for(const o of active)if(o.hole===b&&!o.eaten){const t=o.body.translation();if(t.y<-2){o.eaten=true;o.eatT=0;o.col.setCollisionGroups(grp(G_OBJ,0));}else deactivate(o);}}

/* ================= update ================= */
function startFall(o,h){const dx=h.x-o.x,dy=h.y-o.y,d=Math.hypot(dx,dy);
  let ax,az;if(d>1){ax=dx/d;az=dy/d;}else{const a=rnd(0,TAU);ax=Math.cos(a);az=Math.sin(a);}
  o.fall={h,t:0,dur:.5+o.r*.007,ax,az,t0:Math.max(0,o.tilt)};}

/* ================= SUPER STAR: random power-up; 15 s of invincibility + eat any hole ================= */
let STAR=null,starNext=25,starMesh=null;const STAR_DUR=15,STAR_LIFE=25;
function starGeo(){const s=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,r=i%2?.45:1;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?s.lineTo(x,y):s.moveTo(x,y);}s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.32,bevelEnabled:true,bevelThickness:.16,bevelSize:.12,bevelSegments:3});g.center();return g;}
function makeStarMesh(){const grp=new THREE.Group();
  const star=new THREE.Mesh(starGeo(),new THREE.MeshStandardMaterial({color:'#ffd23f',emissive:'#ffae00',emissiveIntensity:.85,metalness:.55,roughness:.22,envMapIntensity:1.2}));star.castShadow=true;grp.add(star);grp.userData.star=star;
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.35,.6,14,20,1,true),new THREE.MeshBasicMaterial({color:'#ffe680',transparent:true,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=6;grp.add(beam);grp.userData.beam=beam;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.25,.07,8,48),new THREE.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.3;grp.add(ring);grp.userData.ring=ring;
  for(let i=0;i<6;i++){const sp=new THREE.Mesh(new THREE.OctahedronGeometry(.12,0),new THREE.MeshBasicMaterial({color:'#fff6c8'}));grp.add(sp);(grp.userData.sp=grp.userData.sp||[]).push(sp);}
  const rays=new THREE.Sprite(new THREE.SpriteMaterial({map:RAYS,color:'#ffe27a',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.85}));grp.add(rays);grp.userData.rays=rays;
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOWT,color:'#ffcf40',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.9}));grp.add(halo);grp.userData.halo=halo;
  scene.add(grp);return grp;}
function resetStar(){starMusicStop();if(typeof STAR_LIGHT!=='undefined')STAR_LIGHT.intensity=0;const fx=$('starFx');if(fx)fx.style.display='none';STAR=null;starNext=rnd(20,30);if(starMesh)starMesh.visible=false;for(const h of holes){h.starT=0;if(h.starG)h.starG.visible=false;if(h.m&&h.m._star){holeStarFx(h,0);}}const e=$('starHud');if(e)e.classList.add('hidden');const i=$('starInd');if(i)i.style.display='none';}
function spawnStar(){for(let t=0;t<40;t++){const p=randRoadPt();if(!p)break;const x=clamp(p[0],150,W-150),y=clamp(p[1],150,W-150);
    if(holes.some(h=>h.alive&&Math.hypot(h.x-x,h.y-y)<h.r+450))continue;
    if(objs.some(o=>!o.gone&&!o.eaten&&o.h>14&&Math.abs(o.x-x)<o.w/2+35&&Math.abs(o.y-y)<o.d/2+35))continue;STAR={x,y,age:0};if(!starMesh)starMesh=makeStarMesh();starMesh.visible=true;
    toast('A SUPER STAR appeared!');starArrive();return;}
  starNext=5;}
function grabStar(h){STAR=null;if(starMesh)starMesh.visible=false;if(MP.on&&MP.host)mpSend({t:'sg',id:h.pid});starNext=rnd(35,60);h.starT=STAR_DUR;
  for(let i=0;i<70;i++){const a=Math.random()*TAU,sp=h.r*(.8+Math.random()*1.6);spk(h.x,h.r*.4,h.y,Math.cos(a)*sp,h.r*(.6+Math.random()*1.4),Math.sin(a)*sp,STAR_PAL[i%STAR_PAL.length],clamp(h.r*.3,8,60),.8+Math.random()*.6);}
  if(h===player){toast('SUPER STAR! Gobble anyone!');starPickupSound();buzz(80);starFlash();shake=8;}
  else toast(h.name+' got the SUPER STAR!');}

/* ---------- power-up FX: sprites, sparkle particles, rainbow flashing, light, screen glow, music ---------- */
function sprTex(draw,n=128){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');draw(g,n);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
const TWINKLE=sprTex((g,n)=>{const h=n/2,gr=g.createRadialGradient(h,h,0,h,h,h);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.22,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,n,n);
  g.fillStyle='#fff';g.beginPath();for(let i=0;i<8;i++){const a=i/8*Math.PI*2,r=i%2?n*.05:n*.5;g.lineTo(h+Math.cos(a)*r,h+Math.sin(a)*r);}g.closePath();g.fill();});
const GLOWT=sprTex((g,n)=>{const h=n/2,gr=g.createRadialGradient(h,h,0,h,h,h);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.3,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,n,n);});
const RAYS=sprTex((g,n)=>{const h=n/2;for(let i=0;i<16;i++){const a=i/16*Math.PI*2,w=i%2?.05:.09,gr=g.createRadialGradient(h,h,0,h,h,h);gr.addColorStop(0,'rgba(255,255,255,.95)');gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.beginPath();g.moveTo(h,h);g.arc(h,h,h*(i%2?.75:1),a-w,a+w);g.closePath();g.fill();}},256);
const STAR_PAL=['#ffd23f','#ff3b4f','#ffffff','#2fd36b','#3a9cff','#ff9a1f','#c45cff'].map(c=>new THREE.Color(c));
const SPK_N=480,SPK={pos:new Float32Array(SPK_N*3),col:new Float32Array(SPK_N*3),sz:new Float32Array(SPK_N),v:new Float32Array(SPK_N*3),life:new Float32Array(SPK_N),max:new Float32Array(SPK_N),base:new Float32Array(SPK_N*3),i:0};
let spkPts=null;
function spkInit(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(SPK.pos,3));g.setAttribute('color',new THREE.BufferAttribute(SPK.col,3));g.setAttribute('aSize',new THREE.BufferAttribute(SPK.sz,1));
  const m=new THREE.PointsMaterial({size:1,map:TWINKLE,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,fog:false});
  m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('uniform float size;','uniform float size;\nattribute float aSize;').replace('gl_PointSize = size;','gl_PointSize = size*aSize;');};
  spkPts=new THREE.Points(g,m);spkPts.frustumCulled=false;spkPts.renderOrder=5;scene.add(spkPts);}
function spk(x,y,z,vx,vy,vz,c,size,life){if(!spkPts)spkInit();const i=SPK.i;SPK.i=(i+1)%SPK_N;SPK.pos[i*3]=x;SPK.pos[i*3+1]=y;SPK.pos[i*3+2]=z;SPK.v[i*3]=vx;SPK.v[i*3+1]=vy;SPK.v[i*3+2]=vz;
  SPK.base[i*3]=c.r;SPK.base[i*3+1]=c.g;SPK.base[i*3+2]=c.b;SPK.sz[i]=size;SPK.life[i]=life;SPK.max[i]=life;}
function spkUpdate(dt){if(!spkPts)return;for(let i=0;i<SPK_N;i++){if(SPK.life[i]<=0){SPK.col[i*3]=SPK.col[i*3+1]=SPK.col[i*3+2]=0;continue;}SPK.life[i]-=dt;
    const k=Math.max(0,SPK.life[i]/SPK.max[i]),f=Math.min(1,k*1.6)*(1.05+.45*Math.sin(animT*28+i*1.7));
    for(let j=0;j<3;j++){SPK.pos[i*3+j]+=SPK.v[i*3+j]*dt;SPK.col[i*3+j]=SPK.base[i*3+j]*f;}SPK.v[i*3+1]-=dt*14;SPK.v[i*3]*=1-dt*.8;SPK.v[i*3+2]*=1-dt*.8;}
  const g=spkPts.geometry;g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;g.attributes.aSize.needsUpdate=true;}
const STAR_LIGHT=new THREE.PointLight('#ffd23f',0,1,1.2);scene.add(STAR_LIGHT);
function starFxEl(){let e=$('starFx');if(!e){e=document.createElement('div');e.id='starFx';document.body.appendChild(e);const f=document.createElement('div');f.id='starFlash';document.body.appendChild(f);}return e;}
// the star's arrival: the whole screen flashes in colours and fireworks burst across it, with a boom, so nobody misses it
function starArrive(){if(state!=='play')return;let fw=$('fw');if(!fw){fw=document.createElement('div');fw.id='fw';document.body.appendChild(fw);}
  fw.innerHTML='';fw.classList.remove('go');void fw.offsetWidth;fw.classList.add('go');
  const cols=['#ffd23f','#ff5a6a','#5ff0a0','#5fc8ff','#ff9ff3','#ffffff'];
  for(let b=0;b<5;b++){const bx=10+Math.random()*80,by=12+Math.random()*55,dl=b*.22+Math.random()*.1,c1=cols[b%cols.length],c2=cols[(b+2)%cols.length];
    for(let i=0;i<22;i++){const a=i/22*TAU+Math.random()*.2,d=90+Math.random()*90,e=document.createElement('i');
      e.style.cssText=`left:${bx}%;top:${by}%;--dx:${Math.cos(a)*d}px;--dy:${Math.sin(a)*d}px;background:${i%2?c1:c2};box-shadow:0 0 10px 2px ${c1};animation-delay:${dl}s`;fw.appendChild(e);}}
  clearTimeout(starArrive.t);starArrive.t=setTimeout(()=>{fw.classList.remove('go');fw.innerHTML='';},2600);
  buzz(120);shake=Math.max(shake||0,6);fireworkSound();}
function fireworkSound(){if(!AC||muted)return;const t=AC.currentTime;
  for(let b=0;b<3;b++){const t0=t+b*.3,o=AC.createOscillator(),v=AC.createGain();o.type='sine';o.frequency.setValueAtTime(900,t0);o.frequency.exponentialRampToValueAtTime(2400,t0+.22);
    v.gain.setValueAtTime(.04,t0);v.gain.exponentialRampToValueAtTime(.001,t0+.24);o.connect(v).connect(AC.destination);o.start(t0);o.stop(t0+.25);
    const n=AC.createBufferSource(),len=AC.sampleRate*.6|0,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3);
    n.buffer=buf;const g=AC.createGain();g.gain.value=.22;n.connect(g).connect(AC.destination);n.start(t0+.24);}}
function starFlash(){starFxEl();const f=$('starFlash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');}
// original power-up loop: I-vi-IV-V in C, square-wave arpeggio over a bouncing triangle bass
const STARM={on:false,next:0,step:0,id:null},SM_CH=[[60,64,67],[57,60,64],[53,57,60],[55,59,62]],SM_ARP=[0,1,2,3,2,1,3,2];
const mtof=m=>440*Math.pow(2,(m-69)/12);
function smNote(f,t,d,type,g){const o=AC.createOscillator(),v=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+.008);v.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(v).connect(AC.destination);o.start(t);o.stop(t+d+.02);}
function starSched(){if(!STARM.on||!AC)return;if(muted){starMusicStop();return;}
  const fast=player&&player.starT<4,step8=fast?.072:.095;
  while(STARM.next<AC.currentTime+.18){const t=STARM.next,s=STARM.step,bar=Math.floor(s/8)%4,ch=SM_CH[bar],k=s%8;
    if(!paused){const a=SM_ARP[k],m=a===3?ch[0]+12:ch[a];smNote(mtof(m+12),t,step8*.9,'square',.035);
      if(k%2===0)smNote(mtof(ch[0]-24+(k%4===2?12:0)),t,step8*1.6,'triangle',.11);
      if(k===0||k===4)smNote(mtof(ch[2]+24),t,.05,'square',.02);}
    STARM.next+=step8;STARM.step++;}}
function starMusicStart(){if(!AC||muted||STARM.on)return;STARM.on=true;STARM.next=AC.currentTime+.05;STARM.step=0;STARM.id=setInterval(starSched,35);}
function starMusicStop(){STARM.on=false;if(STARM.id)clearInterval(STARM.id);STARM.id=null;}
function starPickupSound(){if(!AC||muted)return;const t=AC.currentTime;[60,64,67,72,76,79,84].forEach((m,i)=>smNote(mtof(m+12),t+i*.045,.18,'square',.05));smNote(mtof(96),t+.32,.4,'triangle',.06);}
function holeStarFx(h,dt){const m=h.m,on=h.starT>0&&h.alive;
  if(m){if(on){if(!m._orig)m._orig={lip:m.lips.material.color.clone(),lipIn:m.lipIn.material.color.clone(),tint:m.glow.material.uniforms.uTint.value.clone()};
      const fl=h.starT<3?5:16,col=STAR_PAL[(Math.floor(animT*fl)+h.idx)%STAR_PAL.length];
      m.lips.material.color.copy(col);m.lips.material.emissive.copy(col).multiplyScalar(.55);m.lipIn.material.color.copy(col).multiplyScalar(.55);m.glow.material.uniforms.uTint.value.copy(col);m._star=true;h._sc=col;}
    else if(m._star){m.lips.material.color.copy(m._orig.lip);m.lips.material.emissive.setRGB(0,0,0);m.lipIn.material.color.copy(m._orig.lipIn);m.glow.material.uniforms.uTint.value.copy(m._orig.tint);m._star=false;}}
  if(!on){if(h.starG)h.starG.visible=false;return;}
  if(!h.starG){const g=new THREE.Group();const disc=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:GLOWT,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.75}));
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.05,8,64).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    const ring2=ring.clone();ring2.material=ring.material.clone();g.add(disc,ring,ring2);g.userData={disc,ring,ring2};scene.add(g);h.starG=g;}
  const G=h.starG,u=G.userData,r=h.r,col=h._sc;G.visible=true;G.position.set(h.x,1.2,h.y);
  u.disc.scale.setScalar(r*3.4);u.disc.material.color.copy(col);u.ring.scale.setScalar(r*1.38*(1+.05*Math.sin(animT*10)));u.ring.material.color.copy(col);
  const ph=(animT*1.4)%1;u.ring2.scale.setScalar(r*(1.3+ph*.9));u.ring2.material.opacity=1-ph;u.ring2.material.color.copy(STAR_PAL[(Math.floor(animT*16)+3)%STAR_PAL.length]);
  // sparkle stream from the rim + trail behind the motion
  h._sa=(h._sa||0)+dt*(h===player?110:55);while(h._sa>=1){h._sa--;const a=Math.random()*TAU,rr=r*(1.05+Math.random()*.25),c=STAR_PAL[(Math.random()*STAR_PAL.length)|0];
    spk(h.x+Math.cos(a)*rr,r*.08+Math.random()*r*.3,h.y+Math.sin(a)*rr,Math.cos(a)*r*.35-h.mvx*r*.6,r*(.6+Math.random()*.9),Math.sin(a)*r*.35-h.mvy*r*.6,c,clamp(r*(.16+Math.random()*.16),5,46),.55+Math.random()*.6);}
  if(h===player){STAR_LIGHT.position.set(h.x,r*1.4,h.y);STAR_LIGHT.color.copy(col);STAR_LIGHT.distance=r*9;STAR_LIGHT.intensity=r*r*.9;}}

function starUpdate(dt){
  for(const h of holes)if(h.starT>0){h.starT=Math.max(0,h.starT-dt);if(!h.alive)h.starT=0;}
  if(MP.on&&!MP.host){if(STAR)STAR.age+=dt;}
  else if(!STAR){starNext-=dt;if(starNext<=0)spawnStar();}
  else{STAR.age+=dt;if(STAR.age>STAR_LIFE){STAR=null;starMesh.visible=false;starNext=rnd(30,45);}
    else for(const h of holes)if(h.alive&&Math.hypot(h.x-STAR.x,h.y-STAR.y)<h.r+starSize()*.9){grabStar(h);break;}}
  // visuals
  if(STAR&&starMesh){const s=starSize(),u=starMesh.userData,t=animT;starMesh.position.set(STAR.x,0,STAR.y);
    u.star.scale.setScalar(s);u.star.position.y=Math.max(s*2.2,30)+Math.sin(t*2.4)*s*.25;u.star.lookAt(camera.position);u.star.rotateY(Math.sin(t*2.6)*.38);
    u.beam.scale.setScalar(s);u.beam.position.y=s*7;u.ring.scale.setScalar(s*(1+.12*Math.sin(t*4)));
    u.sp.forEach((sp,i)=>{const a=t*1.6+i*1.047;sp.position.set(Math.cos(a)*s*1.6,s*(1.2+.9*((i*.37+t*.5)%1)),Math.sin(a)*s*1.6);sp.scale.setScalar(s*(.8+.5*Math.sin(t*6+i)));});
    const sy=u.star.position.y;u.rays.position.set(0,sy,0);u.rays.scale.setScalar(s*(5.2+.5*Math.sin(t*3)));u.rays.material.rotation=t*.6;u.halo.position.set(0,sy,0);u.halo.scale.setScalar(s*(3.4+.35*Math.sin(t*5)));
    u.star.material.emissiveIntensity=.75+.45*Math.sin(t*7);u.beam.material.color.setHSL(.13+.03*Math.sin(t*2),1,.7);
    if(Math.random()<dt*14){const a=Math.random()*TAU;spk(STAR.x+Math.cos(a)*s*1.2,sy+(Math.random()-.5)*s*1.6,STAR.y+Math.sin(a)*s*1.2,Math.cos(a)*s*.4,s*.5,Math.sin(a)*s*.4,STAR_PAL[Math.random()<.7?0:2],s*.5,.9);}
    starMesh.visible=!(STAR_LIFE-STAR.age<5&&Math.sin(STAR.age*14)>.3);}
  for(const h of holes)holeStarFx(h,dt);
  spkUpdate(dt);
  const fx=starFxEl(),pw=player&&player.starT>0&&state==='play';fx.style.display=pw&&!(player.starT<3&&Math.sin(player.starT*16)>0)?'block':'none';
  if(pw&&!STARM.on)starMusicStart();else if(!pw&&STARM.on)starMusicStop();if(!pw)STAR_LIGHT.intensity=0;
  const e=$('starHud');if(e){if(player&&player.starT>0){e.classList.remove('hidden');e.textContent='SUPER STAR '+Math.ceil(player.starT);}else e.classList.add('hidden');}}
function starSize(){return clamp((player?player.r:30)*.5,14,80);}
function starIndicator(){let el=$('starInd');if(!el){el=document.createElement('div');el.id='starInd';el.className='ind star';el.innerHTML='<div class="ar"></div><div class="bd" style="font-size:20px"><svg class="ic" style="width:22px;height:22px" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffd23f" stroke="#1d2450" stroke-width="2" stroke-linejoin="round"/></svg></div>';el.style.setProperty('--c','#ffb800');$('labels').appendChild(el);}if(!STAR||!player||state!=='play'){el.style.display='none';return;}
  const s0=toScreen(STAR.x,starSize()*2,STAR.y);if(s0&&s0[0]>10&&s0[0]<CW-10&&s0[1]>60&&s0[1]<CH-10){el.style.display='none';return;}
  const dx=STAR.x-player.x,dy=(STAR.y-player.y)*.8,L=Math.hypot(dx,dy)||1,hx=CW/2-32,hy=CH/2-64,k=Math.min(hx/Math.abs(dx/L||1e-6),hy/Math.abs(dy/L||1e-6)),x=CW/2+dx/L*k,y=CH/2+8+dy/L*k;
  el.style.display='block';el.style.transform=`translate(${x}px,${y}px)`;el.firstChild.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;}

function eatHole(a,b){
  const bonus=Math.max(5,Math.round(b.score*.1));a.chomp=1;
  if(a.net)mpSend({t:'gob',to:a.pid,bonus,name:b.name});else{a.score+=bonus;grow(a,bonus);}
  b.alive=false;b.respawn=2.5;holeDied(b);setLevel(b,b.lvl-1);b.target=null;
  if(a===player){addPopup(b.x,b.y,'Gobbled '+b.name+'! +'+bonus,a.color);sfx(0,'big');buzz(40);shake=12;}
  if(b===player){showMsg('Oh no! '+a.name+' gobbled you!\nBack in a sec…',2.5);sfx(0,'big');buzz(120);}
}
let animT=0;
function update(dt,elapsed=dt){animT+=dt;SWAY_U.value=animT;trafficFollow(dt);if(state==='play')boatRespawn(dt);
  for(const o of objs){if(o.fall||o.body||o.pose)continue;
    if(o.k==='person'&&state==='play'&&personStep(o,dt))continue;
    if((o.walk||o.wb)&&(o.vx||o.vy)){const s=Math.hypot(o.vx,o.vy);o.ph=(o.ph||0)+s*dt*(o.k==='person'?.42:o.k==='duck'?.55:.3);o.fy=(o.fy??o.yaw)+wrapA(Math.atan2(-o.vy,o.vx)-(o.fy??o.yaw))*Math.min(1,dt*9);}
    if(o.moving){if(o.sail)sail(o,dt);else drive(o,dt);}
    else if(o.walk)walk(o,dt);
    else if(o.wb){o.moveT-=dt;if(o.moveT<=0){o.moveT=rnd(.5,2);const a=rnd(0,TAU),sp=WSPD[o.k]||WSPD.duck,s=Math.random()<.3?0:rnd(sp[0],sp[1]);o.tvx=Math.cos(a)*s;o.tvy=Math.sin(a)*s;}
      const ea=Math.min(1,dt*5);o.vx+=((o.tvx||0)-o.vx)*ea;o.vy+=((o.tvy||0)-o.vy)*ea;if(Math.abs(o.vx)+Math.abs(o.vy)<.5&&!o.tvx&&!o.tvy)o.vx=o.vy=0;
      o.x=clamp(o.x+o.vx*dt,o.wb[0]+6,o.wb[2]-6);o.y=clamp(o.y+o.vy*dt,o.wb[1]+6,o.wb[3]-6);}}
  if(state!=='play'){if(bgOrbit){const o=bgOrbit;o.t+=dt*.08;cam.x=o.x+o.R*Math.cos(o.t);cam.y=o.y+o.R*.75*Math.sin(o.t);}
    else{cam.x+=dt*22;cam.y+=dt*10;if(cam.x>W-350)cam.x=350;if(cam.y>W-350)cam.y=350;}cam.D=targetD(55);return;}
  if(introT>0){introStep(dt,elapsed);return;}
  timeLeft-=dt;raceT+=dt;
  if(MP.on&&!MP.host){if(timeLeft<0)timeLeft=0;}
  else{if(winBy==='score'&&holes.some(h=>h.score>=goal)){updateHud();endGame();return;}
  if(timeLeft<=0){timeLeft=0;updateHud();endGame();return;}}
  if(trucksTick(dt))return;
  for(const h of holes){
    if(h.net){netHole(h,dt);continue;}
    if(!h.alive){h.respawn-=dt;if(h.respawn<=0){spawn(h);if(h===player)$('msg').style.display='none';}continue;}
    let dx,dy;
    if(h.bot){h.think-=dt;if(h.think<=0){h.think=rnd(.3,.5);think(h);}
      if(h.target){if(h.target.eaten||h.target.gone||h.target.alive===false){h.target=null;h.think=0;dx=h.dx;dy=h.dy;}
        else{const tx=h.target.x-h.x,ty=h.target.y-h.y,m=Math.hypot(tx,ty)||1;dx=tx/m;dy=ty/m;if(m<3){dx=0;dy=0;}h.dx=dx;h.dy=dy;}}
      else{dx=h.dx;dy=h.dy;}
      if(WAR()){const f=fleeDir(h);if(f){dx=f[0];dy=f[1];}}
      const mul=(mode==='easy'?.72:1)*h.spd;dx*=mul;dy*=mul;}
    else{[dx,dy]=inputDir();}
    h.mvx+=(dx-h.mvx)*Math.min(1,dt*6);h.mvy+=(dy-h.mvy)*Math.min(1,dt*6);
    if(h.lvT<1){h.lvT=Math.min(1,h.lvT+dt/.45);h.r=h.rFrom+(h.rTo-h.rFrom)*backOut(h.lvT);}
    h.chomp=Math.max(0,h.chomp-dt*4);h.blink-=dt;if(h.blink<0)h.blink=rnd(2,5);
    const sp=(100+(player||h).r*1.6)*(h.starT>0?1.3:1);   // everyone moves at a speed set by YOUR size: you speed up as you grow, chases stay fair
    const nx=clamp(h.x+dx*sp*dt,h.r*.5,W-h.r*.5),ny=clamp(h.y+dy*sp*dt,h.r*.5,W-h.r*.5);
    // ward levels: the hole's centre stays inside the ward (slide along the border)
    if(!CITYGEO||!CITYGEO.ward||maskAt(nx,ny)!==3){h.x=nx;h.y=ny;}else if(maskAt(nx,h.y)!==3)h.x=nx;else if(maskAt(h.x,ny)!==3)h.y=ny;else if(h.bot)h.think=0;
  }
  stepPhysics(dt);
  if(pend.pts){pend.t-=dt;if(pend.t<=0){addPopup(player.x,player.y,'+'+pend.pts);pend.pts=0;}}
  for(const[k,em,txt]of UNL)if(!unlocked.has(k)&&T[k].r<player.rTo*.92){unlocked.add(k);toast(txt);chime();}
  starUpdate(dt);
  for(const a of holes)for(const b of holes){if(a===b||!a.alive||!b.alive||b.starT>0)continue;const sa=a.starT>0;if(!sa&&a.r<=b.r*1.15)continue;
    if(mode==='easy'&&b.human)continue;if(b.net)continue;
    if(Math.hypot(a.x-b.x,a.y-b.y)<(sa?Math.max(a.r-b.r*.5,a.r*.7+b.r*.3):a.r-b.r*.5))eatHole(a,b);}
  runSpawner(dt);
  if(MP.on)mpTick(dt);
  const [tx,ty]=gameplayCameraTarget(cam.D);
  cam.x+=(tx-cam.x)*Math.min(1,dt*3.5);cam.y+=(ty-cam.y)*Math.min(1,dt*3.5);
  cam.D+=(targetD(player.rTo)-cam.D)*Math.min(1,dt*2.2);
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('show');}
  if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').style.display='none';}
  boardT-=dt;if(boardT<=0){boardT=.25;updateHud();}
}

/* ================= render sync ================= */
const _p=new THREE.Vector3();
let shadowHalf=0;
const INDS=[];
function toScreen(x,y,z){_p.set(x,y,z).project(camera);return _p.z>1?null:[(_p.x+1)/2*CW,(1-_p.y)/2*CH];}
function syncScene(now,dt){
  syncTrucks(now);
  if(state==='play'&&introT>0)placeIntroCamera();
  else{PITCH=playPitch;camera.aspect=CW/CH;}
  for(const o of objs){if(o.spawnT<1)o.spawnT=Math.min(1,o.spawnT+dt*2.2);if(o.body||o.fall||o.moving||o.spawnT<1||(o.wb&&(o.vx||o.vy))||o.walk||o.panic>0)setInst(o);}
  updateGhosts(dt);
  for(const im of dirty)im.instanceMatrix.needsUpdate=true;dirty.clear();
  shake=Math.max(0,shake-dt*20);
  const sx=shake?(Math.random()-.5)*shake:0,sz=shake?(Math.random()-.5)*shake:0;
  const D=cam.D,cx=cam.x+sx,cz=cam.y+sz;
  camera.position.set(cx,D*Math.sin(PITCH),cz+D*Math.cos(PITCH));camera.lookAt(cx,0,cz);camera.updateMatrixWorld();
  scene.fog.near=D*1.5;scene.fog.far=D*3.4;skyDome.position.copy(camera.position);skyDome.scale.setScalar(camera.far*.9);camera.near=clamp(D*.04,10,220);camera.far=D*3+1500;camera.updateProjectionMatrix();
  // sun follows the view
  const half=Math.round(D*.8*Math.max(1,camera.aspect)/50)*50+150;
  if(half!==shadowHalf){shadowHalf=half;const sc=sun.shadow.camera;sc.left=-half;sc.right=half;sc.top=half;sc.bottom=-half;sc.updateProjectionMatrix();
    sun.shadow.normalBias=clamp(2*half/sun.shadow.mapSize.x*1.2,.6,6);}
  // snap the shadow to its own pixel grid so it doesn't shimmer as the camera glides
  const texel=2*shadowHalf/sun.shadow.mapSize.x,scx=Math.round(cx/texel)*texel;
  const tz=Math.round((cz-D*.3)/texel)*texel;sun.target.position.set(scx,0,tz);sun.position.set(scx+SUN_DIR.x*1400,SUN_DIR.y*1400,tz+SUN_DIR.z*1400);
  // arrows at the screen edge pointing to opponents you can't see
  let ii=0;if(state==='play'&&introT<=0&&player)for(const h of holes){if(h===player||!h.alive)continue;const s0=toScreen(h.x,0,h.y);
    if(s0&&s0[0]>-10&&s0[0]<CW+10&&s0[1]>40&&s0[1]<CH+10)continue;
    let el=INDS[ii];if(!el){el=document.createElement('div');el.className='ind';el.innerHTML='<div class="ar"></div><div class="bd"><small>Lv</small><b></b></div>';$('labels').appendChild(el);INDS[ii]=el;}ii++;
    const dx=h.x-player.x,dy=(h.y-player.y)*.8,L=Math.hypot(dx,dy)||1,hx=CW/2-28,hy=CH/2-58,k=Math.min(hx/Math.abs(dx/L||1e-6),hy/Math.abs(dy/L||1e-6)),x=CW/2+dx/L*k,y=CH/2+8+dy/L*k;
    const cls='ind'+(h.starT>0?' star':player.rTo>h.rTo*1.15?' prey':h.rTo>player.rTo*1.15?' danger':'');if(el._c!==cls){el.className=cls;el._c=cls;}
    if(el._h!==h){el.style.setProperty('--c',h.color);el._h=h;}const b=el.querySelector('b');if(b._t!==h.lvl){b.textContent=h.lvl;b._t=h.lvl;}
    el.style.display='block';el.style.transform=`translate(${x}px,${y}px)`;el.firstChild.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;}
  for(let j=ii;j<INDS.length;j++)INDS[j].style.display='none';
  starIndicator();
  // holes & labels
  const lead=rank()[0];
  for(const h of holes){syncHole(h,now);if(state==='play'&&introT<=0)trailEmit(h,dt);
    if(state==='play'&&h.alive&&h.m){const s=toScreen(h.x,h.r*1.02,h.y-h.r*.95);
      if(s){const m=h.m,el=m.el;
        const name=h.name;if(m.nm._t!==name){m.nm.textContent=name;m.nm._t=name;}
        const lvl=h.lvl,prog=lvProg(h);
        if(m.lv._t!==lvl){m.lv.textContent=lvl;m.lv._t=lvl;}
        const pw=Math.round(prog*100);if(m.fill._t!==pw){m.fill.style.width=pw+'%';m.fill._t=pw;}
        let cls='hl',nx='';
        if(h===player){cls+=' me';const nu=UNL.find(u=>!unlocked.has(u[0]));nx='';}
        else if(player&&player.alive&&player.rTo>h.rTo*1.15){cls+=' prey';nx='EAT';}
        else if(player&&mode==='normal'&&h.rTo>player.rTo*1.15){cls+=' danger';nx='RUN';}
        if(el._c!==cls){el.className=cls;el._c=cls;}if(m.nx._t!==nx){m.nx.textContent=nx;m.nx._t=nx;}
        el.style.display='flex';el.style.transform=`translate(${s[0]}px,${s[1]}px) translate(-50%,-100%)`;}
      else h.m.el.style.display='none';}}
  for(const p of popups){p.t+=dt*(p.h?.65:1);const s=p.h?toScreen(p.h.x,p.h.r*1.02,p.h.y-p.h.r*.95):toScreen(p.x,10,p.y);
    if(s){p.el.style.transform=`translate(${s[0]}px,${s[1]-(p.h?45+p.t*40:p.t*55+20)}px) translate(-50%,-50%) scale(${p.h?Math.min(1,.6+p.t*3):1})`;p.el.style.opacity=p.h?Math.min(1,(1-p.t)*2.5):1-p.t;}}
  if(popups.some(p=>p.t>=1)){for(const p of popups)if(p.t>=1)p.el.remove();popups=popups.filter(p=>p.t<1);}
  // joystick
  const show=touch&&state==='play';$('joy').style.display=$('knob').style.display=show?'block':'none';
  if(show){$('joy').style.left=touch.ox+'px';$('joy').style.top=touch.oy+'px';$('knob').style.left=touch.x+'px';$('knob').style.top=touch.y+'px';$('knob').style.background=myColor;}
}

/* ---------- see-through: tall things blocking your monster fade out ---------- */
const ghostPool=[];
for(let i=0;i<12;i++){const g=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,transparent:true,opacity:.3,depthWrite:false}));
  g.matrixAutoUpdate=false;g.visible=false;g.castShadow=true;g.frustumCulled=false;g.renderOrder=5;scene.add(g);ghostPool.push(g);}
const ghosted=new Set();
function updateGhosts(dt){const h=player,want=new Set();
  if(state==='play'&&h&&h.alive){const tp=Math.tan(PITCH),nearZ=h.y+h.r*.35;
    for(const o of objs){if(o.eaten||(o.pose&&!o.stk)||(o.gh||o.h)<20||o.spawnT<1||VEHICLES.has(o.k))continue;
      if(Math.abs(o.x-h.x)>o.w/2+h.r*.95)continue;
      if(Math.hypot(o.x-h.x,o.y-h.y)<h.r*1.2+o.r*.3)continue;     // it's going into the mouth: keep it visible
      if(o.y+o.d/2<h.y-h.r*.3)continue;                       // entirely behind the mouth
      if((o.y-o.d/2)-nearZ>(o.gh||o.h)/tp)continue;                   // too short to reach the sight line
      want.add(o);}}
  for(const o of want)if(!ghosted.has(o)&&ghosted.size<ghostPool.length)ghosted.add(o);
  for(const o of ghosted){if(o.eaten||o.gone){o.ghost=false;o.gf=0;ghosted.delete(o);if(!o.gone)setInst(o);continue;}
    const tg=want.has(o)?1:0;o.gf=(o.gf||0)+(tg-(o.gf||0))*Math.min(1,dt*7);
    if(tg===0&&o.gf<.04){o.gf=0;o.ghost=false;ghosted.delete(o);setInst(o);}else if(!o.ghost){o.ghost=true;setInst(o);}}
  let i=0;for(const o of ghosted){const gm=ghostPool[i++];gm.geometry=o.im.geometry;objMatrix(o);gm.matrix.copy(_m);gm.matrixWorldNeedsUpdate=true;
    gm.material.opacity=1-(o.h>200?.93:.84)*o.gf;gm.visible=true;}
  for(;i<ghostPool.length;i++)ghostPool[i].visible=false;}

/* ---------- automatic quality: step down if the device struggles ---------- */
const QUALITY=[{pr:1,sh:0},{pr:1,sh:1024},{pr:Math.min(1.5,DPR),sh:2048},{pr:DPR,sh:2048}];
let qLevel=3,qualityClock=0,qFrames=0,qTime=0;
function applyQuality(){const q=QUALITY[qLevel];renderer.setPixelRatio(q.pr);renderer.setSize(CW,CH);
  const on=q.sh>0;if(on!==renderer.shadowMap.enabled){renderer.shadowMap.enabled=on;sun.castShadow=on;OBJ_MAT.needsUpdate=true;groundMat.needsUpdate=true;outer.material.needsUpdate=true;}
  if(on&&sun.shadow.mapSize.x!==q.sh){sun.shadow.mapSize.set(q.sh,q.sh);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}}
function watchQuality(dt){if(window.__noAuto||state!=='play'||qLevel===0)return;qualityClock+=dt;if(qualityClock<0)return;qFrames++;qTime+=dt;
  if(qTime>=2){const avg=qTime/qFrames;qFrames=0;qTime=0;if(avg>1/42){qLevel--;applyQuality();}}}

/* ================= main loop ================= */
let last=performance.now(),paused=false;
function frame(now){
  const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.05,elapsed);last=Math.max(now,last);
  if(!paused)update(dt,elapsed);syncScene(now,paused?0:dt);if(window.__co){const c=window.__co;camera.position.set(c[0],c[1],c[2]);camera.near=1;camera.updateProjectionMatrix();camera.lookAt(c[3],c[4],c[5]);scene.fog.near=5000;scene.fog.far=9000;}if (renderer) {
    renderer.render(scene,camera);
    if (!paused) watchQuality(dt);
  } else {
    canvasView.draw(camera, PITCH, gcv, W, CITYGEO?.outer || '#83c98a', objs, holes, COLORS, STAR, starSize());
  }
  requestAnimationFrame(frame);
}

/* ================= rewards: coins, skins, trails, daily challenges, sticker book, city stars ================= */
// Everything is saved on this phone. Coins come from every round; they buy hole skins and trails.
const SKINS={
  classic:{name:'Classic',price:0,desc:'Your own colour'},
  pizza:{name:'Pizza',price:150,lip:'#f2b33d',pat:'dots',p2:'#c63a2b',glow:'#ffb347'},
  donut:{name:'Donut',price:150,lip:'#ff8fc8',pat:'sprinkles',glow:'#ff9fd8'},
  shark:{name:'Shark',price:250,lip:'#6f8796',pat:'stripes',p2:'#c9d6de',glow:'#5fc8ff'},
  lava:{name:'Lava',price:250,lip:'#ff5a1f',pat:'swirl',p2:'#a81500',glow:'#ff7a00',emis:'#ff3a00'},
  rainbow:{name:'Rainbow',price:350,lip:'#ffffff',pat:'rainbow',glow:'#ffffff'},
  whirlpool:{name:'River Whirlpool',price:300,lip:'#1fb39a',pat:'swirl',p2:'#0d4a40',glow:'#5ff0d0'},
  blackhole:{name:'Black hole',price:400,lip:'#1b1035',pat:'stars',p2:'#ffffff',glow:'#9b5cff',emis:'#3a1a7a'},
  gold:{name:'Gold',price:500,lip:'#f5c542',pat:'none',glow:'#ffd23f',metal:1},
  gobble:{name:'Gobble Green',city:'town',lip:'#3cc46b',pat:'dots',p2:'#ffe14d',glow:'#7dff9f'},
  deepdish:{name:'Deep Dish',city:'chicago',lip:'#c8742a',pat:'dots',p2:'#b3261e',glow:'#ff9b4a'},
  bigapple:{name:'Big Apple',city:'newyork',lip:'#e0303a',pat:'dots',p2:'#3fa34d',glow:'#ff5a6a'},
  stripes:{name:'Stars & Stripes',city:'dc',lip:'#ffffff',pat:'usflag',glow:'#5fa8ff'},
  unionjack:{name:'Union Jack',city:'london',lip:'#ffffff',pat:'ukflag',glow:'#ff5a6a'},
  sushi:{name:'Sushi',city:'tokyo',lip:'#1d2a22',pat:'rice',p2:'#f7f4ea',glow:'#ff8a7a'},
};
const TRAILS={none:{name:'No trail',price:0},sparkles:{name:'Sparkles',price:100,cols:['#fff6a8','#ffffff','#ffd23f']},bubbles:{name:'Bubbles',price:120,cols:['#bfe9ff','#e6f7ff','#8fd3ff']},
  confetti:{name:'Confetti',price:150,cols:['#ff5a6a','#ffd23f','#5ff0a0','#5fc8ff','#ff9ff3']},hearts:{name:'Hearts',price:150,cols:['#ff5a8a','#ff9fc0','#ff2f6a']},fire:{name:'Fire',price:250,cols:['#ff7a00','#ffd23f','#ff3a00']}};
const STICKERS=[['willis','Willis Tower'],['hancock','Hancock'],['cityhall','City Hall'],['bean','The Bean'],['buckingham','Buckingham Fountain'],['ferris','Ferris Wheel'],
  ['empire','Empire State'],['chrysler','Chrysler Building'],['liberty','Statue of Liberty'],['capitol','The Capitol'],['wamonument','Washington Monument'],['lincoln','Lincoln Memorial'],['whitehouse','White House'],
  ['bigben','Big Ben'],['eye','London Eye'],['towerbridge','Tower Bridge'],['stpauls',"St Paul's"],['gherkin','The Gherkin'],['shard','The Shard'],
  ['castle','Imperial Palace'],['pagoda','Pagoda'],['torii','Torii Gate'],['tokyotower','Tokyo Tower'],['skytree','Skytree'],
  ['rocket','Rocket'],['duckstatue','Giant Duck'],['dino','Dinosaur'],['robot','Giant Robot'],['stadium','Stadium'],['carousel','Carousel']];
const STICK_NAME=Object.fromEntries(STICKERS);
const EAT_GROUPS={cars:['car','taxi','cab','icecream','garbage','fire'],trees:['tree','sakura'],people:['person'],animals:['dog','cat','duck','pigeon'],buses:['bus','dbus'],benches:['bench'],boats:['speedboat','sailboat','tug','watertaxi','tourboat','yacht']};
const GROUP_NAME={cars:'cars',trees:'trees',people:'people',animals:'animals',buses:'buses',benches:'benches',boats:'boats'};
let SAVE={coins:0,owned:['classic'],trails:['none'],skin:'classic',trail:'none',stickers:[],stars:{},daily:null,streak:0,lastAll:''};
try{const s=JSON.parse(localStorage.getItem('gobbleSave')||'null');if(s)SAVE=Object.assign(SAVE,s);}catch(e){}
const saveGame=()=>{try{localStorage.setItem('gobbleSave',JSON.stringify(SAVE));}catch(e){}cloudDirty();};
// ---------- saving on the Gobble Town home server (cloud.js) ----------
// Everything is still kept on the phone. When the game is served from the home server, the same progress is also
// sent there a moment after it changes, and a returning phone (or one restored with name + PIN) gets it back.
function cloudProfile(){let best=0,name='',t=0;try{best=+localStorage.getItem('gobblePhysBest')||0;name=localStorage.getItem('gobbleName')||'';t=+localStorage.getItem('gobbleSaveT')||0;}catch(e){}
  return{t,beat:[...beaten],best,name,save:SAVE};}
let cloudTimer=0;
function cloudDirty(){try{localStorage.setItem('gobbleSaveT',Date.now());}catch(e){}
  if(!Cloud.on)return;clearTimeout(cloudTimer);cloudTimer=setTimeout(()=>Cloud.save(cloudProfile()).then(cloudApply),1500);}
function cloudApply(p){if(!p||!p.save)return;
  for(const k of Object.keys(p.save))SAVE[k]=p.save[k];
  beaten=new Set((p.beat||[]).filter(c=>CITIES[c]));
  try{localStorage.setItem('gobbleSave',JSON.stringify(SAVE));localStorage.setItem('gobbleBeat',JSON.stringify([...beaten]));
    if(p.t)localStorage.setItem('gobbleSaveT',p.t);
    if(p.best>(+localStorage.getItem('gobblePhysBest')||0))localStorage.setItem('gobblePhysBest',p.best);
    const nm=$('name').value.trim();if(p.name&&p.name!=='Me'&&(!nm||nm==='Me')){$('name').value=p.name;localStorage.setItem('gobbleName',p.name);}}catch(e){}
  try{showBest();updCoins();refreshMaps();softRender();}catch(e){}}
// redraw the open Skins/Me screen after a sync, but never while someone is typing a name or PIN there
function softRender(){if($('extras').classList.contains('hidden'))return;if([...$('xBody').querySelectorAll('input')].some(i=>i.value&&i.id!=='meName'))return;renderExtras();}
// The player at the top of the Gobble Score board gives the game its name: "Zed's Gobble Town".
function showChamp(){if(!Cloud.on)return;Cloud.top().catch(()=>{});Cloud.leaders().then(L=>{const c=L.champion,el=$('champ');
  if(!c){el.classList.add('hidden');document.title='Gobble Town';return;}
  const t=c.name+'\u2019s';el.textContent=t;el.classList.toggle('long',t.length>8);el.classList.remove('hidden');
  document.title=c.name+'\u2019s Gobble Town';$('menu').querySelector('.logo').setAttribute('aria-label',document.title);}).catch(()=>{});}
// Keep the leader's name and the boards live: someone playing next to you sees their name take over within seconds.
setInterval(()=>{if(!Cloud.on||document.hidden||state==='play')return;showChamp();
  if(!$('extras').classList.contains('hidden')&&xTab==='top')Promise.all([Cloud.leaders(),Cloud.top()]).then(()=>{if(xTab==='top')renderExtras();}).catch(()=>{});},5000);
// The name typed on the start screen is the player's name on the champions board: no sign-up, no extra step.
let nameT=0;
// Step 2 asks for a name and a 4-number PIN (only with the home server). The PIN brings that name, with its progress, to any device.
// NAME.state: '' not checked yet, 'ok' this device owns the name and it has a PIN, 'new' free (or ours) but needs a PIN,
// 'taken' someone has it with a PIN (the right PIN brings it here), 'blocked' someone has it with no PIN, 'bad' not allowed.
const NAME={state:'',name:''};
// New name: make up a PIN (shown as numbers). Taken name: type the PIN you made (hidden).
function namePinUI(show,kind){$('namePin').classList.toggle('hidden',!show);const i=$('namePinIn');
  if(kind==='new'){i.placeholder='Make up 4 numbers';i.type='tel';}else if(kind==='taken'){i.placeholder='Your PIN';i.type='password';}}
function nameSay(t,cls){const el=$('nameMsg');el.className='namemsg'+(cls?' '+cls:'');el.textContent=t;}
function playingAs(P){return P.rank===1&&P.total>500?'✓ You are #1! The game is named after you.':P.rank?'✓ Playing as '+P.claimed+' (#'+P.rank+' on the champions board).':'✓ Playing as '+P.claimed+'.';}
function checkName(){const n=$('name').value.trim();
  if(!Cloud.on)return Promise.resolve();
  if(!nameOk()){NAME.state='';namePinUI(false);nameSay('Your name goes on the champions board.');return Promise.resolve();}
  return Cloud.setName(n,'',true).then(P=>{if($('name').value.trim()!==n)return;NAME.name=n;
      if(P.status==='mine'&&P.mineHasPin){NAME.state='ok';namePinUI(false);nameSay(playingAs(P),'ok');showChamp();return;}
      NAME.state='new';namePinUI(true,'new');nameSay('New player! Make up any 4 numbers for your PIN and remember them. It’s your passcode to play as '+n+' on any phone and in every game.','ok');})
    .catch(e=>{if($('name').value.trim()!==n)return;const d=e.data||{};NAME.name=n;
      NAME.state=d.taken?(d.hasPin?'taken':'blocked'):'bad';namePinUI(NAME.state==='taken','taken');
      nameSay(NAME.state==='taken'?d.name+' already plays here. If that’s you, type the PIN you made. If not, pick another name.':NAME.state==='blocked'?'Someone already has the name '+d.name+'. Pick another name.':e.message,'bad');});}
function boardName(now){if(!Cloud.on)return;clearTimeout(nameT);NAME.state='';nameT=setTimeout(checkName,now?0:700);}
// Is the name ready to play? Saves a new name with its PIN, or brings a taken name here with the right PIN. (Always yes without the home server.)
let nameBusy=null;
async function nameReady(quiet){if(!nameOk())return false;if(!Cloud.on)return true;
  if(nameBusy)return nameBusy;
  nameBusy=(async()=>{clearTimeout(nameT);const n=$('name').value.trim();
    if(!NAME.state||NAME.name!==n)await checkName();
    if(NAME.state==='ok')return true;
    if(NAME.state!=='new'&&NAME.state!=='taken')return false;
    const pin=$('namePinIn').value.trim();
    if(!/^\d{4}$/.test(pin)){if(!quiet)nameSay(NAME.state==='taken'?'Type the 4-number PIN you made for '+n+'.':'Make up 4 numbers for your PIN, and remember them.','bad');return false;}
    try{if(NAME.state==='taken'){cloudApply(await Cloud.restore(n,pin,cloudProfile()));toast('Welcome back, '+n+'!');}
      else{await Cloud.setName(n,pin);toast('Saved! Use PIN '+pin+' to play as '+n+' on any device.');}
      chime();$('namePinIn').value='';await checkName();return NAME.state==='ok';}
    catch(e){nameSay(e.message,'bad');return false;}})();
  try{return await nameBusy;}finally{nameBusy=null;}}
$('namePinIn').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')$('next2').click();});
$('name').addEventListener('input',()=>boardName());
$('dice').addEventListener('click',()=>boardName(true));
if(!BG)Cloud.start(cloudProfile()).then(p=>{if(!Cloud.on)return;useOwnPeerServer('peerjs');showChamp();boardName(true);$('mpBtn').textContent='Multiplayer';qmBanner();
  document.body.classList.add('cloud');cloudApply(p);wardsCheck();});
// once the home server knows this is David, bring the ward levels (and a ward he was last playing) back
function wardsCheck(){if(wardsOk()&&savedWard&&state==='menu'&&cityId==='town'&&!MP.on)pickCity(savedWard);refreshMaps();}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
function cityUnlockedSkins(){const got=[];for(const[id,s]of Object.entries(SKINS))if(s.city&&beaten.has(s.city)&&!SAVE.owned.includes(id)){SAVE.owned.push(id);got.push(id);}return got;}
// After a win that gives a new skin: a popup shows it and asks to equip it (it is used from the next round).
let skinQ=[];
function skinPopNext(){const id=skinQ.shift(),w=$('skinPop');if(!id){w.classList.add('hidden');return;}const k=SKINS[id];
  $('skinPv').style.cssText=`background-image:url(${skinTex(id).image.toDataURL()})`;$('skinName').textContent=k.name;
  const pv=$('skinPv');pv.style.animation='none';void pv.offsetWidth;pv.style.animation='';
  w.dataset.skin=id;w.classList.remove('hidden');chime();}
$('skinEquip').onclick=()=>{const id=$('skinPop').dataset.skin;SAVE.skin=id;saveGame();toast(SKINS[id].name+' is on! You\u2019ll have it next round.');skinPopNext();};
$('skinLater').onclick=()=>skinPopNext();
$('skinInv').onclick=()=>{skinQ=[];$('skinPop').classList.add('hidden');openExtras('skins');};
// three challenges a day, the same for everyone on that date
function dailyList(){const d=today();if(SAVE.daily&&SAVE.daily.date===d)return SAVE.daily.list;
  let h=0;for(const c of d)h=(h*31+c.charCodeAt(0))>>>0;const r=()=>{h=(h*1664525+1013904223)>>>0;return h/4294967296;};
  const gs=Object.keys(EAT_GROUPS).filter(g=>g!=='boats'),g1=gs[Math.floor(r()*gs.length)];let g2=gs[Math.floor(r()*gs.length)];if(g2===g1)g2=gs[(gs.indexOf(g1)+1)%gs.length];
  const n={cars:25,trees:40,people:30,animals:15,buses:6,benches:20};const open=CITY_ORDER.filter(c=>cityOpen(c,false));const city=open[Math.floor(r()*open.length)];
  const list=[{type:'eat',g:g1,n:n[g1],prog:0,coins:40},{type:'level',n:[10,12,15][Math.floor(r()*3)],prog:0,coins:40},r()<.5?{type:'eat',g:g2,n:n[g2],prog:0,coins:40}:{type:'win',city,n:1,prog:0,coins:60}];
  SAVE.daily={date:d,list};saveGame();return list;}
function dailyText(c){return c.type==='eat'?'Gobble '+c.n+' '+GROUP_NAME[c.g]:c.type==='level'?'Reach level '+c.n+' in one round':'Win a round in '+CITIES[c.city].name;}
let roundNews=[];   // things to show on the end screen
function dailyBump(type,val,amount=1){const L=dailyList();for(const c of L){if(c.done)continue;let hit=false;
    if(c.type==='eat'&&type==='eat'&&EAT_GROUPS[c.g].includes(val)){c.prog=Math.min(c.n,c.prog+amount);hit=true;}
    if(c.type==='level'&&type==='level'&&val>=c.n){c.prog=c.n;hit=true;}
    if(c.type==='win'&&type==='win'&&val===c.city){c.prog=1;hit=true;}
    if(hit&&c.prog>=c.n){c.done=true;SAVE.coins+=c.coins;roundNews.push('Daily done: '+dailyText(c)+' (+'+c.coins+' coins)');if(state==='play')toast('Daily challenge done! +'+c.coins);
      if(L.every(x=>x.done)&&SAVE.lastAll!==SAVE.daily.date){const y=new Date(Date.now()-864e5),yd=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();
        SAVE.streak=SAVE.lastAll===yd?SAVE.streak+1:1;SAVE.lastAll=SAVE.daily.date;const b=Math.min(100,20*SAVE.streak);SAVE.coins+=b;roundNews.push('All 3 dailies done! Streak '+SAVE.streak+' (+'+b+' coins)');}}}
  saveGame();}
// called for every thing the player gobbles
let lastBurp=0;
function rewardsEat(o,h){dailyBump('eat',o.k);
  if(STICK_NAME[o.k]&&!SAVE.stickers.includes(o.k)){SAVE.stickers.push(o.k);SAVE.coins+=25;saveGame();toast('New sticker: '+STICK_NAME[o.k]+'! +25');roundNews.push('New sticker: '+STICK_NAME[o.k]+' (+25 coins)');}
  if(o.r>h.r*.55&&o.r>14&&performance.now()-lastBurp>1500){lastBurp=performance.now();burp(o.r);}}
function burp(size){if(!AC||muted)return;const t=AC.currentTime,o=AC.createOscillator(),v=AC.createGain(),f=AC.createBiquadFilter();o.type='sawtooth';
  const f0=Math.max(70,160-size*.6);o.frequency.setValueAtTime(f0,t);o.frequency.linearRampToValueAtTime(f0*.62,t+.38);f.type='lowpass';f.frequency.value=520;f.Q.value=6;
  v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.22,t+.04);v.gain.setValueAtTime(.2,t+.25);v.gain.exponentialRampToValueAtTime(.001,t+.45);
  const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=28;lg.gain.value=.12;lfo.connect(lg).connect(v.gain);
  o.connect(f).connect(v).connect(AC.destination);o.start(t);o.stop(t+.5);lfo.start(t);lfo.stop(t+.5);}
// end of a round: coins, city stars, dailies
function rewardsEnd(pos,rk){const base=Math.round(player.score/(40*(PMUL||1))),bonus=[25,12,6,0][pos-1]||0,earn=Math.max(5,Math.min(150,base)+bonus);SAVE.coins+=earn;
  let stars=0;if(!MP.on&&pos===1){const second=rk[1]?Math.max(1,rk[1].score):1,ratio=player.score/second;stars=ratio>=2?3:ratio>=1.5?2:1;
    const was=SAVE.stars[cityId]||0;if(stars>was)SAVE.stars[cityId]=stars;dailyBump('win',cityId);}
  dailyBump('level',player.lvl);const ns=cityUnlockedSkins();for(const id of ns)roundNews.push('New skin unlocked: '+SKINS[id].name+'!');skinQ.push(...ns);saveGame();
  return{earn,stars};}
// skin look: a patterned rim drawn on a small canvas
const SKIN_TEX={};
function skinTex(id){if(SKIN_TEX[id])return SKIN_TEX[id];const s=SKINS[id],c=document.createElement('canvas');c.width=512;c.height=64;const g=c.getContext('2d');
  g.fillStyle=s.lip;g.fillRect(0,0,512,64);const R=(a,b)=>a+Math.random()*(b-a);
  if(s.pat==='dots')for(let i=0;i<22;i++){g.fillStyle=s.p2;g.beginPath();g.arc(i*23.3+R(0,8),R(14,50),R(6,9),0,TAU);g.fill();}
  if(s.pat==='rice')for(let i=0;i<60;i++){g.fillStyle=s.p2;g.beginPath();g.ellipse(R(0,512),R(30,64),R(3,5),R(2,3),R(0,3),0,TAU);g.fill();}
  if(s.pat==='sprinkles')for(let i=0;i<90;i++){g.fillStyle=['#ffffff','#ffd23f','#5fc8ff','#5ff0a0','#b07cff'][i%5];g.save();g.translate(R(0,512),R(4,60));g.rotate(R(0,3));g.fillRect(-5,-1.5,10,3);g.restore();}
  if(s.pat==='stripes')for(let i=0;i<16;i++){g.fillStyle=s.p2;g.fillRect(i*32,40,16,24);}
  if(s.pat==='swirl')for(let i=0;i<10;i++){g.strokeStyle=s.p2;g.lineWidth=6;g.beginPath();for(let x=0;x<60;x+=4)g.lineTo(i*52+x,32+Math.sin(x*.15+i)*18);g.stroke();}
  if(s.pat==='stars')for(let i=0;i<50;i++){g.fillStyle=s.p2;g.globalAlpha=R(.4,1);g.fillRect(R(0,512),R(0,64),2,2);}
  if(s.pat==='rainbow'){const cs=['#ff5a6a','#ff9f1c','#ffd23f','#5ff0a0','#5fc8ff','#b07cff'];for(let i=0;i<24;i++){g.fillStyle=cs[i%6];g.fillRect(i*21.4,0,21.4,64);}}
  if(s.pat==='usflag'){for(let i=0;i<7;i++){g.fillStyle=i%2?'#ffffff':'#c8243a';g.fillRect(0,i*9.2,512,9.2);}g.fillStyle='#1f3a8a';for(let k=0;k<4;k++)g.fillRect(k*128,0,48,64);g.fillStyle='#fff';for(let i=0;i<40;i++)g.fillRect((i%4)*128+R(4,44),R(4,60),3,3);}
  if(s.pat==='ukflag'){g.fillStyle='#1f3a8a';g.fillRect(0,0,512,64);for(let k=0;k<4;k++){const x=k*128;g.strokeStyle='#fff';g.lineWidth=14;g.beginPath();g.moveTo(x,0);g.lineTo(x+128,64);g.moveTo(x+128,0);g.lineTo(x,64);g.stroke();
    g.strokeStyle='#c8243a';g.lineWidth=5;g.stroke();g.fillStyle='#fff';g.fillRect(x+52,0,24,64);g.fillRect(x,22,128,20);g.fillStyle='#c8243a';g.fillRect(x+57,0,14,64);g.fillRect(x,26,128,12);}}
  g.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=4;SKIN_TEX[id]=t;return t;}
function skinLipMat(id,color){const s=SKINS[id];if(!s||!s.lip)return glossy(color,.3,.45);
  const m=new THREE.MeshStandardMaterial({color:'#ffffff',map:skinTex(id),roughness:s.metal?.22:.32,metalness:s.metal?.85:0,envMap:beanMat().envMap,envMapIntensity:s.metal?1.1:.45});
  if(s.emis){m.emissive=new THREE.Color(s.emis);m.emissiveIntensity=.55;}return m;}
// trail: a little burst of bits behind a moving hole
for(const t of Object.values(TRAILS))if(t.cols)t.c3=t.cols.map(c=>new THREE.Color(c));
function trailEmit(h,dt){const tr=TRAILS[h.trail];if(!tr||!tr.cols||!h.alive||!dt)return;const mv=Math.hypot(h.x-(h._px??h.x),h.y-(h._py??h.y))/dt;h._px=h.x;h._py=h.y;h._tr=(h._tr||0)+dt*(mv>20?26:5);
  while(h._tr>1){h._tr--;const a=Math.random()*TAU,r=h.r*(.9+Math.random()*.3),x=h.x+Math.cos(a)*r,y=h.y+Math.sin(a)*r,c=tr.c3[Math.floor(Math.random()*tr.c3.length)],s=Math.max(4,h.r*.14);
    if(h.trail==='bubbles')spk(x,2,y,0,s*.9,0,c,s*1.2,1.1);else if(h.trail==='fire')spk(x,2,y,(Math.random()-.5)*6,s*1.6,(Math.random()-.5)*6,c,s,.6);
    else if(h.trail==='confetti')spk(x,s*.5,y,(Math.random()-.5)*20,s*2,(Math.random()-.5)*20,c,s*.8,.9);else spk(x,s*.4,y,0,s*1.1,0,c,s*(h.trail==='hearts'?1.1:.8),.8);}}

/* ================= menu wiring ================= */
// ---------- the Skins / Trails / Daily / Stickers screen ----------
let xTab='skins';
function updCoins(){$('coinN').textContent=SAVE.coins;$('coinN2').textContent=SAVE.coins;const dd=dailyList().every(c=>c.done);$('xDailyDot').classList.toggle('hidden',dd);$('chalDot').classList.toggle('hidden',dd);}
function openExtras(t){cityUnlockedSkins();xTab=t||xTab;$('extras').classList.remove('hidden');renderExtras();}
function renderExtras(){updCoins();[...$('xTabs').children].forEach(b=>b.classList.toggle('on',b.dataset.t===xTab));let h='';
  if(xTab==='skins'){h='<p class="xnote">Win a city to get its skin for free. Others cost coins.</p><div class="xgrid">'+Object.entries(SKINS).map(([id,k])=>{const own=SAVE.owned.includes(id),on=SAVE.skin===id;
      const pv=k.lip?`background-image:url(${skinTex(id).image.toDataURL()})`:`background:${myColor}`;
      const btn=on?'<button disabled>In use</button>':own?`<button class="use" data-skin="${id}">Use</button>`:k.city?`<button disabled>Win ${esc(CITIES[k.city].name)}</button>`:`<button data-buy="${id}" ${SAVE.coins<k.price?'disabled':''}><span class="coin"></span>${k.price}</button>`;
      return `<div class="xitem ${on?'on':''}"><div class="pv" style="${pv}"></div>${esc(k.name)}${btn}</div>`;}).join('')+'</div>';}
  if(xTab==='trails'){h='<p class="xnote">A trail follows your hole around the city.</p><div class="xgrid">'+Object.entries(TRAILS).map(([id,k])=>{const own=SAVE.trails.includes(id),on=SAVE.trail===id;
      const btn=on?'<button disabled>In use</button>':own?`<button class="use" data-trail="${id}">Use</button>`:`<button data-buyt="${id}" ${SAVE.coins<k.price?'disabled':''}><span class="coin"></span>${k.price}</button>`;
      return `<div class="xitem ${on?'on':''}"><div class="tv">${(k.cols||[]).map(c=>`<i style="background:${c}"></i>`).join('')}</div>${esc(k.name)}${btn}</div>`;}).join('')+'</div>';}
  if(xTab==='daily'){const L=dailyList(),n=new Date(),mid=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1),hrs=Math.ceil((mid-n)/36e5);
    h=`<p class="xnote">New challenges in ${hrs} h. Finish all 3 every day to grow your streak${SAVE.streak?' (now '+SAVE.streak+')':''}.</p>`+L.map(c=>`<div class="dch ${c.done?'done':''}">${esc(dailyText(c))}<small><span class="coin"></span>${c.coins}</small><div class="bar"><i style="width:${Math.round(c.prog/c.n*100)}%"></i></div></div>`).join('');}
  if(xTab==='top'){h='<div id="xChamps"></div><p class="xnote">Best round in each city (without a points boost).</p><div id="xCities">Loading…</div>';
    const champs=L=>{const el=$('xChamps');if(!el)return;const P=L.points;
      el.innerHTML=`<div class="xtop champs"><b>Gobble Score champions</b>${L.list.length?'<ol>'+L.list.slice(0,10).map(r=>`<li><span>${esc(r.name)}</span><span>${r.total.toLocaleString()}</span></li>`).join('')+'</ol>':'<small>Nobody yet. Play a round to get on the board!</small>'}
        <div class="how2">#1 gets the game named after them (once they pass 500 points). Points: city won ${P.city} · star ${P.star} · sticker ${P.sticker} · win ${P.win} · round ${P.game} · minute played ${P.minute} · skin or trail ${P.item} · streak day ${P.streak}</div></div>`;};
    const cities=t=>{const el=$('xCities');if(!el)return;el.innerHTML=CITY_ORDER.map(c=>{const L=t[c]||[];return `<div class="xtop"><b>${esc(CITIES[c].name)}</b>${L.length?'<ol>'+L.map(r=>`<li><span>${esc(r.name)}</span><span>${r.score}</span></li>`).join('')+'</ol>':'<small>No scores yet. Be the first!</small>'}</div>`;}).join('');};
    queueMicrotask(()=>{if(Cloud.lastLeaders)champs(Cloud.lastLeaders);if(Cloud.lastTop)cities(Cloud.lastTop);});   // show the last copy at once
    Cloud.leaders().then(champs).catch(()=>{});
    Cloud.top().then(cities).catch(()=>{const el=$('xCities');if(el&&!Cloud.lastTop)el.textContent='Could not load scores right now.';});}
  if(xTab==='me'){const P=Cloud.player||{},nm=esc(($('name').value||'').trim().slice(0,12));
    h=`<div class="xme"><b>Your Gobble Score</b><span class="total">${(P.total||0).toLocaleString()}</span><small>${P.rank?(P.rank===1?(P.total>500?'You are #1! The game is named after you.':'You are #1! Get past 500 points and the game is named after you.'):'You are #'+P.rank+' on the champions board.'):'Play a round to get on the champions board. #1 gets the game named after them!'}</small></div>`+
      `<p class="xnote">${P.games?'You have played '+P.games+' round'+(P.games===1?'':'s')+(P.minutes?' ('+P.minutes+' min)':'')+' and won '+(P.wins||0)+'. ':''}This phone saves your coins, cities and stickers on the Gobble Town server automatically.</p>`+
      (P.claimed&&P.hasPin?`<div class="xme"><b>Saved as ${esc(P.claimed)}</b><small>On another phone, open Me, tap “I played before”, and type ${esc(P.claimed)} and your PIN.</small></div>`
        :`<div class="xme"><b>Playing on another phone too?</b><small>${P.claimed?'Your progress is saved as '+esc(P.claimed)+'. ':''}Add a 4-number PIN to bring it to another phone.</small>
          <input id="meName" maxlength="12" placeholder="Name" value="${esc(P.claimed||(nm==='Me'?'':nm))}" autocomplete="off"><input id="mePin" maxlength="4" placeholder="PIN" inputmode="numeric" pattern="[0-9]*" autocomplete="off">
          <button data-act="claim">Add my PIN</button></div>`)+
      `<div class="xme"><b>I played before</b><small>Type the name and PIN you saved on your other phone. What you did on this phone is kept too.</small>
        <input id="rsName" maxlength="12" placeholder="Name" autocomplete="off"><input id="rsPin" maxlength="4" placeholder="PIN" inputmode="numeric" pattern="[0-9]*" autocomplete="off">
        <button data-act="restore">Get my progress</button></div><p class="xerr" id="meErr" role="alert"></p>`;}
  if(xTab==='stickers'){const got=SAVE.stickers.length;h=`<p class="xnote">${got} of ${STICKERS.length} landmarks gobbled. Each new one is worth 25 coins.</p><div class="xgrid">`+STICKERS.map(([k,n])=>SAVE.stickers.includes(k)?`<div class="stk got"><b>★</b>${esc(n)}</div>`:'<div class="stk"><b>?</b>Not yet</div>').join('')+'</div>';}
  $('xBody').innerHTML=h;}
$('xTabs').onclick=e=>{const b=e.target.closest('button');if(b){xTab=b.dataset.t;renderExtras();}};
$('xBody').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
  if(d.act){const err=t=>{const el=$('meErr');if(el)el.textContent=t;};b.disabled=true;
    const job=d.act==='claim'?Cloud.claim($('meName').value,$('mePin').value).then(()=>{try{localStorage.setItem('gobbleName',Cloud.player.claimed);$('name').value=Cloud.player.claimed;}catch(e){}chime();renderExtras();wardsCheck();})
      :Cloud.restore($('rsName').value,$('rsPin').value,cloudProfile()).then(p=>{cloudApply(p);try{localStorage.setItem('gobbleName',Cloud.player.claimed);$('name').value=Cloud.player.claimed;}catch(e){}chime();renderExtras();toast('Welcome back, '+Cloud.player.claimed+'!');wardsCheck();});
    job.catch(x=>{b.disabled=false;err(x.message);});return;}
  if(d.skin){SAVE.skin=d.skin;}else if(d.trail){SAVE.trail=d.trail;}
  else if(d.buy){const k=SKINS[d.buy];if(SAVE.coins<k.price)return;SAVE.coins-=k.price;SAVE.owned.push(d.buy);SAVE.skin=d.buy;chime();}
  else if(d.buyt){const k=TRAILS[d.buyt];if(SAVE.coins<k.price)return;SAVE.coins-=k.price;SAVE.trails.push(d.buyt);SAVE.trail=d.buyt;chime();}
  saveGame();renderExtras();};
$('xClose').onclick=()=>{$('extras').classList.add('hidden');updCoins();};
$('xSkins').onclick=()=>{initAudio();openExtras('skins');};$('xTop').onclick=()=>{initAudio();openExtras('top');};$('xMe').onclick=()=>{initAudio();if(Cloud.on)Cloud.refresh(cloudProfile()).then(()=>{if(xTab==='me')softRender();}).catch(()=>{});openExtras('me');};$('xDaily').onclick=()=>{initAudio();openExtras('daily');};$('chalBtn').onclick=()=>{initAudio();openExtras('daily');};$('xStick').onclick=()=>{initAudio();openExtras('stickers');};
updCoins();

const sw=$('swatches');
COLORS.forEach((c,i)=>{const b=document.createElement('button');b.setAttribute('aria-label', ['Red','Blue','Purple','Green','Yellow','Pink','Orange'][i] + ' hole');b.className='sw'+(i?'':' on');b.style.background=c;b.onclick=()=>{myColor=c;[...sw.children].forEach(x=>x.classList.remove('on'));b.classList.add('on');};sw.appendChild(b);});
function optGroup(id,fn){const el=$(id);el.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{el.querySelectorAll('.opt').forEach(x=>x.classList.remove('on'));b.classList.add('on');fn(b.dataset.v);});}
const setHC=c=>{$('menu').style.setProperty('--hc',c);const i=Math.max(0,COLORS.indexOf(c));$('mimg').src=$('aimg').src='img/mascot'+i+'.webp';};COLORS.forEach((c,i)=>{const im=new Image();im.src='img/mascot'+i+'.webp';});setHC(myColor);[...sw.children].forEach((b,i)=>b.addEventListener('click',()=>setHC(COLORS[i])));
const FUN_NAMES=['Chompy','Munchy','Gulpy','Nom Nom','Biggie','Slurpy','Crumbs','Snacky','Zoomer','Gobbles','Burpy','Tummy','Chewy','Mega Mouth','Hungry Hank','Dizzy'];
$('dice').onclick=()=>{const n=FUN_NAMES[Math.floor(Math.random()*FUN_NAMES.length)];$('name').value=n.length<9&&Math.random()<.4?n+' '+(2+Math.floor(Math.random()*98)):n;};
optGroup('modes',v=>mode=v);
// ---------- ward tiles and the alder portrait (a cartoon in the game's style: their mouth is the hole) ----------
// the proclamation picture: a pothole with a big red NO sign over it
function drawPothole(cv,w){const c=cv.getContext('2d'),S=cv.width,k=S/240;c.save();c.scale(k,k);c.clearRect(0,0,240,240);
  const E=(x,y,rx,ry,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();};
  const J=(cx,cy,rx,ry,amt,n,seed,col)=>{c.beginPath();for(let i=0;i<n;i++){const a=i/n*TAU,q=1+(hash(i,seed)-.5)*amt;c.lineTo(cx+Math.cos(a)*rx*q,cy+Math.sin(a)*ry*q);}c.closePath();c.fillStyle=col;c.fill();};
  c.fillStyle='#4a4f55';c.fillRect(0,0,240,240);for(let i=0;i<500;i++){c.fillStyle=hash(i,1)<.5?'rgba(255,255,255,.08)':'rgba(0,0,0,.14)';c.fillRect(hash(i,2)*240,hash(i,3)*240,2,2);}
  c.fillStyle='#f2c230';for(let y=6;y<240;y+=40)c.fillRect(222,y,8,22);
  c.strokeStyle='#1f2226';c.lineWidth=2.5;c.lineCap='round';for(let i=0;i<8;i++){let a=hash(i,21)*TAU,x=120+Math.cos(a)*86,y=150+Math.sin(a)*72;c.beginPath();c.moveTo(x,y);for(let s=0;s<3;s++){a+=(hash(i*3+s,22)-.5)*1.1;x+=Math.cos(a)*18;y+=Math.sin(a)*18;c.lineTo(x,y);}c.stroke();}
  J(120,145,92,80,.24,30,11,'#30343a');J(120,152,70,56,.15,24,12,'#5c6168');E(120,152,60,48,'#2e2822');E(120,156,44,32,'#1a1714');
  for(let i=0;i<70;i++){const a=hash(i,61)*TAU,d=.86+hash(i,62)*.2,r=2+hash(i,64)*3.2;E(120+Math.cos(a)*60*d,152+Math.sin(a)*48*d,r,r*.75,['#8a8d91','#6b6e72','#a09a90'][i%3]);}
  c.strokeStyle='#d0202e';c.lineWidth=16;c.beginPath();c.arc(120,140,92,0,TAU);c.stroke();c.beginPath();c.moveTo(55,75);c.lineTo(185,205);c.stroke();   // NO POTHOLES
  c.restore();}
// ---------- ward tile pictures: a cartoon of the neighbourhood (drawn here, so no image files) ----------
function drawWardArt(cv,n){const c=cv.getContext('2d'),S=cv.width/400;c.save();c.scale(S,S);const O='#1d2450';
  const P=(pts,fill,lw=3)=>{c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(const q of pts.slice(1))c.lineTo(q[0],q[1]);c.closePath();c.fillStyle=fill;c.fill();if(lw){c.lineWidth=lw;c.strokeStyle=O;c.lineJoin='round';c.stroke();}};
  const R=(x,y,w,h,fill,lw=3)=>P([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],fill,lw);
  const E=(x,y,rx,ry,fill,lw=3)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();if(lw){c.lineWidth=lw;c.strokeStyle=O;c.stroke();}};
  const win=(x,y,w,h,cols,rows,col)=>{const gw=w/cols,gh=h/rows;c.fillStyle=col;for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)c.fillRect(x+i*gw+gw*.25,y+j*gh+gh*.25,gw*.5,gh*.5);};
  const sky=(a,b,sun)=>{const g=c.createLinearGradient(0,0,0,320);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,400,320);
    if(sun){E(sun[0],sun[1],34,34,sun[2],0);}
    for(const[x,y,k]of[[70,52,1],[300,40,.8],[200,80,.6]]){c.fillStyle='rgba(255,255,255,.85)';for(const[dx,dy,r]of[[0,0,22],[24,-8,26],[50,2,20],[26,8,22]]){c.beginPath();c.arc(x+dx*k,y+dy*k,r*k,0,TAU);c.fill();}}};
  const label=t=>{c.font='bold 22px "Lilita One","Arial Rounded MT Bold",sans-serif';c.textAlign='center';c.lineWidth=6;c.strokeStyle=O;c.strokeText(t,200,304);c.fillStyle='#ffd23f';c.fillText(t,200,304);};
  if(n===42){sky('#ff8a3d','#ffd36b',[330,120,'#fff3b0']);
    R(0,250,400,70,'#2fbf71',0);c.fillStyle='#29a463';c.fillRect(0,262,400,58);
    const bl=[[10,140,46,'#f1a35b'],[60,110,40,'#7fc4ff'],[250,150,40,'#ff9f9f'],[345,120,50,'#9ad0ff']];for(const[x,y,w,col]of bl){R(x,y,w,262-y,col);win(x,y+8,w,254-y,3,Math.floor((254-y)/18),'#fff6c8');}
    R(108,60,64,202,'#2a2e36');R(118,40,44,22,'#2a2e36');R(126,22,28,20,'#2a2e36');c.lineWidth=4;c.strokeStyle=O;for(const x of[132,148]){c.beginPath();c.moveTo(x,22);c.lineTo(x,-4);c.stroke();}win(108,64,64,196,4,11,'#ffd36b');
    P([[188,262],[194,70],[232,70],[238,262]],'#1f2a3a');c.strokeStyle='#5b6a80';c.lineWidth=2;for(let y=90;y<250;y+=40){c.beginPath();c.moveTo(192,y);c.lineTo(234,y+40);c.moveTo(234,y);c.lineTo(192,y+40);c.stroke();}c.lineWidth=4;c.strokeStyle=O;for(const x of[204,222]){c.beginPath();c.moveTo(x,70);c.lineTo(x,40);c.stroke();}
    P([[292,262],[296,96],[306,80],[322,80],[330,96],[334,262]],'#9fd4f2');c.beginPath();c.moveTo(313,80);c.lineTo(313,46);c.stroke();
    const g=c.createLinearGradient(110,200,260,290);g.addColorStop(0,'#f4f8ff');g.addColorStop(.5,'#8aa1b8');g.addColorStop(1,'#e8eef6');
    c.beginPath();c.ellipse(190,262,92,44,0,Math.PI,0);c.lineTo(282,262);c.quadraticCurveTo(190,250,98,262);c.closePath();c.fillStyle=g;c.fill();c.lineWidth=3;c.strokeStyle=O;c.stroke();
    c.fillStyle='rgba(255,255,255,.7)';c.beginPath();c.ellipse(160,236,30,8,-.2,0,TAU);c.fill();label('THE LOOP');}
  if(n===44){sky('#4aa8ff','#bfe6ff',[60,60,'#fff3b0']);R(0,230,400,90,'#5cbf60',0);
    R(10,120,70,140,'#c96a4a');win(14,130,62,120,3,5,'#fff6c8');R(330,110,64,150,'#a9746a');win(334,120,58,130,3,5,'#fff6c8');
    R(70,150,260,110,'#8a3a2e');for(let x=78;x<322;x+=26){c.fillStyle='#6e2b22';c.fillRect(x,160,14,90);}R(70,140,260,14,'#2e6b3a');
    for(const x of[90,310]){R(x-3,40,6,110,'#90a4ae',2);R(x-22,30,44,16,'#fff59d');}
    R(118,110,8,140,'#4a4a4a',2);R(274,110,8,140,'#4a4a4a',2);R(96,70,208,64,'#c8102e',4);R(108,82,184,40,'#c8102e',0);
    c.font='bold 30px "Lilita One","Arial Rounded MT Bold",sans-serif';c.textAlign='center';c.fillStyle='#ffffff';c.fillText('WRIGLEY FIELD',200,114);
    c.fillStyle='#2e6b3a';c.beginPath();c.moveTo(0,262);for(let x=0;x<=400;x+=20)c.quadraticCurveTo(x+10,250,x+20,262);c.lineTo(400,320);c.lineTo(0,320);c.fill();label('WRIGLEYVILLE');}
  if(n===4){sky('#3d7fe0','#a8dcff',[340,58,'#fff3b0']);R(0,200,400,60,'#3aa0e8',0);c.fillStyle='rgba(255,255,255,.5)';for(let x=10;x<400;x+=46)c.fillRect(x,214+(x%3)*10,22,3);
    R(0,250,400,70,'#5cbf60',0);
    c.beginPath();c.moveTo(70,250);c.lineTo(90,150);c.quadraticCurveTo(200,96,310,150);c.lineTo(330,250);c.closePath();c.fillStyle='#c9d3dc';c.fill();c.lineWidth=3;c.strokeStyle=O;c.stroke();
    c.beginPath();c.moveTo(96,150);c.quadraticCurveTo(200,108,304,150);c.lineWidth=8;c.strokeStyle='#1d2b4f';c.stroke();c.lineWidth=5;c.strokeStyle='#e85d2a';c.beginPath();c.moveTo(100,162);c.quadraticCurveTo(200,124,300,162);c.stroke();
    R(40,180,320,16,'#efe8d6');for(let x=52;x<350;x+=26){R(x,196,12,60,'#f6f0e2',2);}R(40,252,320,10,'#e2dbc8');
    label('SOLDIER FIELD');}
  if(n===25){sky('#ff7aa8','#ffd36b',[60,70,'#fff3b0']);R(0,240,400,80,'#d9c7a6',0);
    const cs=['#ffd23f','#1fa37a','#e23d6b','#3a86ff','#ff8c42','#8338ec'];
    R(0,150,70,100,'#e8875a');for(let i=0;i<4;i++)R(6+i*15,160,12,80,cs[i],0);R(330,140,70,110,'#5cc8b8');for(let i=0;i<4;i++)R(336+i*15,150,12,90,cs[i+2],0);
    c.strokeStyle=O;c.lineWidth=2;c.beginPath();c.moveTo(0,40);c.quadraticCurveTo(200,90,400,40);c.stroke();for(let i=0;i<12;i++){const x=16+i*33,y=40+50*Math.sin(Math.PI*x/400)*.8;R(x,y,24,26,cs[i%6],1.5);}
    R(92,140,40,120,'#ead9b8');R(268,140,40,120,'#ead9b8');R(84,110,232,38,'#ead9b8');R(96,118,208,22,'#f2e6c8',2);
    R(96,118,60,22,'#1f8a4c',0);R(244,118,60,22,'#c8243a',0);c.font='bold 15px "Lilita One",sans-serif';c.textAlign='center';c.fillStyle=O;c.fillText('BIENVENIDOS',200,135);
    P([[76,110],[200,62],[324,110]],'#b5532c');E(200,96,12,12,'#ffffff');label('LITTLE VILLAGE');}
  if(n===41){sky('#5fb0ff','#d6f0ff',[340,60,'#fff3b0']);R(0,236,400,84,'#8fd07a',0);R(0,258,400,30,'#5d6066',0);c.fillStyle='#fff';for(let x=10;x<400;x+=40)c.fillRect(x,271,22,4);
    R(170,70,22,170,'#e7e3da');P([[150,70],[212,70],[220,44],[142,44]],'#2f6f9e');R(146,36,70,10,'#e7e3da');
    R(220,170,170,70,'#d6dde4');R(220,190,170,16,'#3d7fb8',0);for(let x=234;x<390;x+=34){c.beginPath();c.arc(x+12,170,16,Math.PI,0);c.fillStyle='#eef2f5';c.fill();c.lineWidth=3;c.strokeStyle=O;c.stroke();}
    c.save();c.translate(96,130);c.rotate(-.28);E(0,0,78,13,'#f4f6f8');P([[-10,0],[30,0],[-22,52],[-40,52]],'#e3e7ec');P([[-10,0],[30,0],[-22,-44],[-40,-44]],'#e3e7ec');P([[-74,-2],[-56,-2],[-74,-36],[-86,-36]],'#1f4e9c');
    for(let x=-40;x<60;x+=12)E(x,-3,3,3,'#3a86ff',0);c.restore();label("O'HARE");}
  c.restore();}
{const box=$('wardMaps');for(const id of WARD_ORDER){const w=WARDS[id],b=document.createElement('button');b.className='opt mapc ward';b.dataset.v=id;
  const cv=document.createElement('canvas');cv.width=400;cv.height=320;drawWardArt(cv,w.n);b.appendChild(cv);const nm=w.alder.split(' ');
  const sp=document.createElement('span');sp.innerHTML=esc(ordinal(w.n))+' Ward<small>Play as '+esc(nm[0][0]+'.'+nm.slice(1).join(' '))+'</small>';b.appendChild(sp);box.appendChild(b);}}
function pickCity(v){if(cityId===v)return;cityId=v;city=CITIES[v];try{localStorage.setItem('gobbleMap',v);}catch(e){}if(state!=='menu')newTown();}
// the home screen always shows downtown Chicago (the Loop, 42nd Ward): a slow loop past City Hall, Willis Tower and the Bean,
// kept well inside the ward so the edge of the map never shows. The real map is built when a game starts.
const MENU_BG='w42',BG_SIGHTS=new Set(['cityhall','willis','bean','trumptower']);let bgOrbit=null;
function menuBackdrop(){if(bgOrbit)return;const c=city;city=CITIES[MENU_BG];newTown();city=c;
  // pick the loop with the most tall buildings and sights along it, where every point of it (and a margin) is on land inside the ward
  const big=objs.filter(o=>o.h>60||BG_SIGHTS.has(o.k)),R=260,ok=(x,y)=>{for(let a=0;a<TAU;a+=TAU/24)for(const m of[0,260]){const r=R+m;if(!isLand(x+r*Math.cos(a),y+r*.75*Math.sin(a)))return false;}return isLand(x,y);};
  let best=null,bs=-1;for(let y=400;y<W-400;y+=80)for(let x=400;x<W-400;x+=80){if(!ok(x,y))continue;let sc=0;
    for(const o of big){const d=Math.hypot((o.x-x)/R,(o.y-y)/(R*.75));if(d<1.6)sc+=BG_SIGHTS.has(o.k)?8:1;}if(sc>bs){bs=sc;best=[x,y];}}
  if(!best){const L=objs.filter(o=>BG_SIGHTS.has(o.k));best=L.length?[L[0].x,L[0].y]:[W/2,W/2];}
  bgOrbit={x:best[0],y:best[1],R,t:0};cam.x=best[0]+R;cam.y=best[1];}
// show every city, grey out the ones not won yet, and keep the pick on an open city
const LOCK_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="#ffd23f" stroke="#1d2450" stroke-width="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="#1d2450" stroke-width="2.4"/></svg>';
const shortName=id=>id==='dc'?'DC':CITIES[id].name;
function refreshMaps(){const fr=menuFriends,wk=wardsOk();for(const el of document.querySelectorAll('#step3 .wardh,#wardHint,#wardMaps'))el.style.display=wk?'':'none';let firstOpen=null,lastOpen='town';const wardOn=!!(CITIES[cityId]&&CITIES[cityId].ward);
  $('step3').querySelectorAll('.mapc').forEach(b=>{const v=b.dataset.v,open=cityOpen(v,fr),O=ORD(v),i=O.indexOf(v);
    b.classList.toggle('locked',!open);b.classList.toggle('won',beaten.has(v));b.setAttribute('aria-disabled',open?'false':'true');
    let lk=b.querySelector('.lk');if(!open){if(!lk){lk=document.createElement('i');lk.className='lk';b.appendChild(lk);}
      lk.innerHTML=LOCK_SVG+'<em>'+(fr?'Win it solo first':'Win '+shortName(O[i-1])+' first')+'</em>';}else if(lk)lk.remove();
    let st=b.querySelector('.st');const n=SAVE.stars[v]||0;if(n&&!fr){if(!st){st=document.createElement('i');st.className='st';b.appendChild(st);}st.textContent='★'.repeat(n)+'☆'.repeat(3-n);}else if(st)st.remove();
    if(open){if(!firstOpen)firstOpen=v;lastOpen=v;}});
  if(!cityOpen(cityId,fr))pickCity(lastOpen);
  $('step3').querySelectorAll('.opt').forEach(b=>b.classList.toggle('on',b.dataset.v===cityId));
  const n=CITY_ORDER.filter(c=>beaten.has(c)).length,nw=WARD_ORDER.filter(c=>beaten.has(c)).length;
  $('wardHint').textContent=fr?'Wards you have won by yourself are open here.':'Finish 1st to win the next ward · '+nw+' of '+WARD_ORDER.length+' won';
  $('unlHint').textContent=fr?'Cities you have won by yourself are open here.':n>=CITY_ORDER.length?'You beat every city! Pick any one.':'Finish 1st to unlock the next city · '+n+' of '+CITY_ORDER.length+' won';}
$('step3').querySelectorAll('.mapc').forEach(b=>b.onclick=()=>{if(!b.classList.contains('locked')){pickCity(b.dataset.v);refreshMaps();return;}
  const O=ORD(b.dataset.v),i=O.indexOf(b.dataset.v);b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');
  $(O===WARD_ORDER?'wardHint':'unlHint').textContent=menuFriends?'Win '+CITIES[b.dataset.v].name+' in single player to play it with friends.':'Finish 1st in '+CITIES[O[i-1]].name+' to unlock '+CITIES[b.dataset.v].name+'.';});
$('step3').querySelectorAll('.opt').forEach(b=>b.classList.toggle('on',b.dataset.v===cityId));function updLen(){const sc=winBy==='score';$('goals').style.display=sc?'':'none';$('lens').style.display=sc?'none':'';$('lensLbl').textContent=sc?'Race to level':'Round length';
  if(sc){const L=+$('goalR').value;goal=lvPts(L);$('lenV').textContent='Lv '+L+' · '+goal.toLocaleString()+' pts';}else{const m=+$('lenR').value;roundLen=timeLen=m*60;$('lenV').textContent=m+' min';}
  try{localStorage.setItem('gobbleLen',$('lenR').value);localStorage.setItem('gobbleGoal',$('goalR').value);}catch(e){}}
try{const a=localStorage.getItem('gobbleLen'),b=localStorage.getItem('gobbleGoal');if(a)$('lenR').value=a;if(b)$('goalR').value=b;}catch(e){}
$('lenR').oninput=updLen;$('goalR').oninput=updLen;
optGroup('wins',v=>{winBy=v;updLen();roundLen=v==='score'?2400:timeLen;});updLen();
const PMULS=[1,1.5,2,3,4,5];let PMUL=1;
function setPmul(i){PMUL=PMULS[i]||1;$('pmul').value=i;$('pmulV').textContent=PMUL+'×'+(PMUL>1?' faster':'');try{localStorage.setItem('gobblePmul',i);}catch(e){}}
$('pmul').oninput=e=>setPmul(+e.target.value);try{setPmul(+localStorage.getItem('gobblePmul')||0);}catch(e){setPmul(0);}
function showBest(){try{const b=+localStorage.getItem('gobblePhysBest');if(b)$('best').textContent='Best score: '+b;}catch(e){}}
try{const n=localStorage.getItem('gobbleName');if(n&&n.trim()!=='Me')$('name').value=n;}catch(e){}showBest();
// The start screen is three steps: 1 Play / Play with friends, 2 name + type of game, 3 city, then OK starts the game
// (or, for friends, opens the host/join screen).
let menuFriends=false,physReady=false;
function menuStep(n){const m=$('menu');m.dataset.step=n;m.scrollTop=0;if(+n===3)refreshMaps();
  $('go3').disabled=!physReady&&!menuFriends;$('go3').textContent=menuFriends?'OK!':physReady?'OK!':'Loading…';}
$('play').onclick=()=>{initAudio();menuFriends=false;menuStep(2);};
const QM={on:false,lobby:null,timer:0,view:null,busy:false,startAt:0,lastJoin:'',going:false,pending:false};
$('mpBtn').onclick=()=>{initAudio();menuFriends=true;
  if(Cloud.on){QM.pending=true;nameReady(true).then(ok=>{if(ok){QM.pending=false;qmStart();}else menuStep(2);});return;}   // home server: straight into the lobby (after a name)
  menuStep(2);};
$('back2').onclick=()=>{QM.pending=false;menuStep(1);};
// everyone types a name before playing (it is their name on the champions board)
const nameOk=()=>{const n=$('name').value.trim();return n.length>=2&&n.toLowerCase()!=='me';};
function nameShake(){const pinOn=!$('namePin').classList.contains('hidden'),i=pinOn?$('namePinIn'):$('name');i.classList.remove('shake');void i.offsetWidth;i.classList.add('shake');i.focus();}
function needName(){const el=$('nameMsg'),i=$('name');el.className='namemsg bad';el.textContent='Type your name first (at least 2 letters).';
  i.classList.remove('shake');void i.offsetWidth;i.classList.add('shake');i.focus();}
$('next2').onclick=async()=>{if(!nameOk())return needName();if(!(await nameReady()))return nameShake();try{localStorage.setItem('gobbleName',$('name').value);}catch(e){}cloudDirty();boardName(true);if(QM.pending){QM.pending=false;menuStep(1);qmStart();return;}menuStep(3);};
$('back3').onclick=()=>menuStep(2);
$('go3').onclick=async()=>{if(!nameOk()){menuStep(2);return needName();}if(!(await nameReady())){menuStep(2);return nameShake();}initAudio();try{localStorage.setItem('gobbleName',$('name').value);}catch(e){}if(menuFriends)mpOpen();else newGame();};
$('nextCity').onclick=()=>{initAudio();pickCity($('nextCity').dataset.v);newGame();};
$('again').onclick=()=>{initAudio();if(MP.on){if(MP.host)mpStartRound();return;}newGame();};
$('toMenu').onclick=()=>{updCoins();showChamp();mpLeave();$('over').classList.add('hidden');menuFriends=false;menuStep(2);$('menu').classList.remove('hidden');$('mute').classList.add('hidden');state='menu';
  for(const h of holes)disposeHole(h);holes=[];clearPopups();showBest();menuBackdrop();};
function setPause(p){if(state!=='play')return;if(paused&&!p)last=performance.now();paused=p&&!MP.on;$('restart').classList.toggle('hidden',MP.on);$('pausem').classList.toggle('hidden',!p);touch=null;for(const k in keys)keys[k]=false;}
$('pause').onclick=()=>setPause(true);$('resume').onclick=()=>setPause(false);
$('restart').onclick=()=>{if(MP.on)return;paused=false;$('pausem').classList.add('hidden');initAudio();newGame();};
$('quit').onclick=()=>{updCoins();mpLeave();resetStar();paused=false;$('pausem').classList.add('hidden');clearBanners();['topl','timer','board','pause','mute'].forEach(i=>$(i).classList.add('hidden'));
  menuStep(1);$('menu').classList.remove('hidden');state='menu';for(const h of holes)disposeHole(h);holes=[];clearPopups();for(const el of INDS)el.style.display='none';showBest();menuBackdrop();};
addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='p'||e.key==='P'){if(state==='play')setPause(!paused);}});
$('mute').onclick=()=>{muted=!muted;$('mute').innerHTML=muted?'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#35546a"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="#e2584d" stroke-width="2.4" stroke-linecap="round"/></svg>':'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#35546a"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#35546a" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';};
$('name').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.target.blur();$('next2').click();}});
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden && state === 'play') setPause(true);
});

/* ================= multiplayer: up to 4 phones, on any network =================
   The host phone runs the clock, the SUPER STAR and the computer players. Every phone moves
   its own hole, keeps its own score and sends both out 15 times a second. Each phone builds the
   same city from a shared seed and swallows things locally, so the world matches closely. When
   one hole gobbles another, the gobbled player's phone decides and tells the gobbler.     */
const MP={on:false,host:false,net:null,me:null,lobby:[],roster:[],seed:1,sendT:0,table:new Map(),saved:null,starGone:0};
const MP_DELAY=130,MP_RATE=1/15,MP_MAX=1+MAX_GUESTS;
const r1=v=>Math.round(v*10)/10;
function withSeed(seed,build){const R=Math.random;let a=seed>>>0;
  Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
  try{build();}finally{Math.random=R;}}
function mpSend(m){const n=MP.net;if(!n)return;
  if(!MP.host){n.toHost(m);return;}
  if(m.to===undefined)n.all(m);else if(n.conns.has(m.to))n.to(m.to,m);else mpHandle(m,'host');}
function mpPack(h){return[h.pid,r1(h.x),r1(h.y),h.lvl,h.xp,h.score,h.alive?1:0,r1(h.starT||0)];}
function mpTick(dt){MP.sendT-=dt;if(MP.sendT>0)return;MP.sendT=MP_RATE;
  const mine=holes.filter(h=>!h.net).map(mpPack);
  if(MP.host){for(const e of mine)MP.table.set(e[0],e);
    MP.net.all({t:'ST',h:[...MP.table.values()],tl:r1(timeLeft),s:STAR?[Math.round(STAR.x),Math.round(STAR.y),r1(STAR.age)]:0});}
  else MP.net.toHost({t:'st',h:mine});}
function mpApply(e){const h=holes.find(x=>x.net&&x.pid===e[0]);if(!h)return;const now=performance.now();
  h.buf.push({t:now,x:e[1],y:e[2],alive:!!e[6]});if(h.buf.length>40)h.buf.shift();h.last=now;
  if(e[3]!==h.lvl){const up=e[3]>h.lvl;h.lvl=e[3];h.rFrom=h.r;h.rTo=lvR(h.lvl);h.lvT=0;if(up)h.chomp=1;}
  h.xp=e[4];h.score=e[5];h.starT=e[7];}
// a hole driven by another phone: show it a moment behind, sliding smoothly between updates
function netHole(h,dt){const b=h.buf,now=performance.now();
  if(h.lvT<1){h.lvT=Math.min(1,h.lvT+dt/.45);h.r=h.rFrom+(h.rTo-h.rFrom)*backOut(h.lvT);}
  h.chomp=Math.max(0,h.chomp-dt*4);
  if(!b.length||now-h.last>5000){h.alive=false;return;}
  const tt=now-MP_DELAY;let i=0;while(i<b.length-1&&b[i+1].t<=tt)i++;
  const A=b[i],B=b[i+1];let x=A.x,y=A.y;
  if(B&&tt>A.t&&A.alive===B.alive){const k=clamp((tt-A.t)/(B.t-A.t||1),0,1);x=A.x+(B.x-A.x)*k;y=A.y+(B.y-A.y)*k;}
  if(i>2)b.splice(0,i-1);
  const sp=(100+(player||h).r*1.6)*dt||1;h.mvx=clamp((x-h.x)/sp,-1,1);h.mvy=clamp((y-h.y)/sp,-1,1);
  h.x=x;h.y=y;h.alive=A.alive;if(!h.alive)h.starT=0;}
function mpStar(s){if(performance.now()<MP.starGone)return;
  if(s&&!STAR){STAR={x:s[0],y:s[1],age:s[2]};if(!starMesh)starMesh=makeStarMesh();starMesh.visible=true;toast('A SUPER STAR appeared!');starArrive();}
  else if(!s&&STAR){STAR=null;if(starMesh)starMesh.visible=false;}}
function mpHandle(m,from){if(!MP.on||!m||typeof m!=='object')return;
  switch(m.t){
  case 'hello':if(!MP.host)return;if(state==='play'){MP.net.to(from,{t:'busy'});MP.net.kick(from);return;}mpAddGuest(from,m);break;
  case 'lobby':if(!MP.host){MP.lobby=m.players;mpRenderLobby();}break;
  case 'start':if(!MP.host)mpBegin(m);break;
  case 'st':if(MP.host&&Array.isArray(m.h))for(const e of m.h){if(e[0]!==from)continue;MP.table.set(from,e);if(state==='play')mpApply(e);}break;
  case 'ST':if(!MP.host&&state==='play'){if(winBy==='time'&&typeof m.tl==='number')timeLeft=m.tl;mpStar(m.s);for(const e of m.h)if(e[0]!==MP.me)mpApply(e);}break;
  case 'gob':if(MP.host&&MP.net.conns.has(m.to)){MP.net.to(m.to,m);return;}
    {const h=holes.find(x=>!x.net&&x.pid===m.to),bonus=Math.max(0,Math.min(1e6,+m.bonus||0));
      if(h&&state==='play'){h.score+=bonus;h.chomp=1;grow(h,bonus);
        if(h===player){addPopup(player.x,player.y,'Gobbled '+String(m.name).slice(0,12)+'! +'+bonus,player.color);sfx(0,'big');buzz(40);shake=12;}}}break;
  case 'sg':if(MP.host||state!=='play')return;MP.starGone=performance.now()+1500;
    if(m.id===MP.me)grabStar(player);else{STAR=null;if(starMesh)starMesh.visible=false;const h=holes.find(x=>x.pid===m.id);if(h)toast(h.name+' got the SUPER STAR!');}break;
  case 'end':if(MP.host||state!=='play')return;for(const[id,sc]of m.sc){const h=holes.find(x=>x.pid===id);if(h)h.score=sc;}updateHud();endGame();break;
  case 'full':mpDropped('That game is full. Up to 4 phones can play.');break;
  case 'busy':mpDropped('That game is in the middle of a round. Try again when it ends.');break;
  case 'bye':mpDropped('The host left the game.');break;
  }}
function mpAddGuest(id,m){if(MP.lobby.some(p=>p.id===id))return;if(MP.lobby.length>=MP_MAX){MP.net.to(id,{t:'full'});MP.net.kick(id);return;}
  const used=new Set(MP.lobby.map(p=>p.color));let color=COLORS.includes(m.color)&&!used.has(m.color)?m.color:COLORS.find(c=>!used.has(c));
  const name=String(m.name||'Player').trim().slice(0,12)||'Player';
  MP.lobby.push({id,name,color,skin:SKINS[m.skin]?m.skin:'classic',trail:TRAILS[m.trail]?m.trail:'none'});mpLobbyChanged();}
function mpLobbyChanged(){MP.net.all({t:'lobby',players:MP.lobby});mpRenderLobby();}
function mpGuestLeft(id){const p=MP.lobby.find(x=>x.id===id);MP.lobby=MP.lobby.filter(x=>x.id!==id);MP.table.delete(id);
  if(state==='play'){const h=holes.find(x=>x.pid===id);if(h){h.last=0;toast(h.name+' left the game');}}
  else if(p)mpLobbyChanged();}
function mpStartRound(){if(!MP.host)return;
  const roster=MP.lobby.map(p=>({id:p.id,name:p.name,color:p.color,skin:p.skin,trail:p.trail,bot:false}));
  if($('mpBots').checked){const used=new Set(roster.map(r=>r.color)),pool=BOTS.filter(b=>!used.has(b[1])).sort(()=>Math.random()-.5);
    for(let i=0;roster.length<4&&i<pool.length;i++)roster.push({id:'bot'+i,name:pool[i][0],color:pool[i][1],bot:true});}
  const m={t:'start',seed:(Math.random()*2147483647)>>>0,city:cityId,mode,winBy,timeLen,goal,pmul:PMUL,roster};
  MP.net.all(m);mpBegin(m);}
function mpBegin(m){if(!MP.saved)MP.saved={cityId,mode,winBy,timeLen,goal,PMUL};
  cityId=CITIES[m.city]?m.city:'town';city=CITIES[cityId];mode=m.mode==='normal'?'normal':'easy';winBy=m.winBy==='score'?'score':'time';
  timeLen=+m.timeLen||120;goal=+m.goal||1050;PMUL=+m.pmul||1;MP.seed=m.seed>>>0;MP.roster=m.roster;MP.table.clear();MP.sendT=0;MP.starGone=0;
  if(!MP.roster.some(r=>r.id===MP.me))return;
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  if(QM.on)qmStop(false);
  $('mp').classList.add('hidden');$('menu').classList.add('hidden');initAudio();newGame();}
function mpOverButtons(){const a=$('again'),b=$('toMenu');
  if(MP.on){a.disabled=!MP.host;a.textContent=MP.host?'NEXT ROUND':'Waiting for host…';b.textContent='Leave game';}
  else{a.disabled=false;a.textContent='PLAY AGAIN';b.textContent='Change settings';}}
function mpLeave(){if(!MP.net)return;const n=MP.net;MP.net=null;
  if(MP.host){n.all({t:'bye'});setTimeout(()=>n.close(),250);}else n.close();
  MP.on=false;MP.host=false;MP.lobby=[];MP.roster=[];MP.table.clear();
  if(MP.saved){({cityId,mode,winBy,timeLen,goal,PMUL}=MP.saved);city=CITIES[cityId];MP.saved=null;if(state!=="play")menuBackdrop();}
  $('restart').classList.remove('hidden');mpOverButtons();}
function mpDropped(msg){if(!MP.on)return;mpLeave();
  if(QM.on&&state==='menu')return;   // in the lobby: the server hands out the next room
  if(state!=='menu'){$('over').classList.add('hidden');$('quit').onclick();}
  mpOpen();mpErr(msg);}
function mpErr(t){$('mpErr').textContent=t||'';}
function mpView(v){$('mpHome').classList.toggle('hidden',v!=='home');$('mpRoom').classList.toggle('hidden',v!=='room');}
// the game's address with the room code on the end: opening it fills the code in on the Play with friends screen
function mpInviteUrl(){const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('join',MP.net.code);return u.toString();}
async function mpShareInvite(){const url=mpInviteUrl(),b=$('mpShare');
  try{if(navigator.share){await navigator.share({title:'Gobble Town',text:'Join my Gobble Town game! Code '+MP.net.code,url});return;}}catch(e){if(e&&e.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(url);b.textContent='Link copied!';setTimeout(()=>b.textContent='Send invite link',1800);}catch(e){mpErr(url);}}
function mpOpen(code){mpErr('');mpView(MP.on?'room':'home');if(code)$('mpCode').value=cleanCode(code);$('mp').classList.remove('hidden');}
function mpRenderLobby(){$('mpCodeV').textContent=MP.net?MP.net.code:'----';
  $('mpList').innerHTML=MP.lobby.map(p=>`<div class="${p.id===MP.me?'me':''}"><span><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</span><span>${p.id==='host'?'host':p.id===MP.me?'you':''}</span></div>`).join('')+
    Array.from({length:MP_MAX-MP.lobby.length},()=>'<div class="empty"><span>Open spot</span></div>').join('');
  $('mpHint').textContent=MP.host?'Friends can scan this with their camera, or open the game, tap Play with friends, and enter the code.':'You\'re in! Waiting for the host to start…';
  const showInvite=MP.host&&!!MP.net;$('mpQr').classList.toggle('hidden',!showInvite);$('mpShare').classList.toggle('hidden',!showInvite);
  if(showInvite&&$('mpQr').dataset.code!==MP.net.code){$('mpQr').dataset.code=MP.net.code;
    try{const q=qrcode(0,'M');q.addData(mpInviteUrl());q.make();$('mpQr').innerHTML=q.createSvgTag({cellSize:5,margin:3,scalable:true});}catch(e){$('mpQr').classList.add('hidden');}}
  $('mpStart').classList.toggle('hidden',!MP.host);$('mpBotsL').classList.toggle('hidden',!MP.host);$('mpSet').classList.toggle('hidden',!MP.host);}
function mpWire(n){n.on('msg',mpHandle).on('leave',id=>{if(MP.host)mpGuestLeft(id);}).on('lost',()=>mpDropped('Lost the connection to the host.')).on('error',e=>console.warn('net',e));}
function mpMe(){return{name:(($('name').value||'Me').trim().slice(0,12)||'Me'),color:myColor,skin:SAVE.skin,trail:SAVE.trail};}
$('mpHost').onclick=async()=>{const b=$('mpHost');b.disabled=true;b.textContent='Making a room…';mpErr('');
  const n=new Net();mpWire(n);
  try{await n.host();MP.net=n;MP.on=true;MP.host=true;MP.me='host';MP.lobby=[{id:'host',...mpMe()}];mpRenderLobby();mpView('room');}
  catch(e){n.close();mpErr('Could not make a room. Check the internet connection and try again.');}
  b.disabled=false;b.textContent='HOST A GAME';};
$('mpJoin').onclick=async()=>{const code=cleanCode($('mpCode').value);if(code.length!==4){mpErr('Type the 4-letter code from the host phone.');return;}
  const b=$('mpJoin');b.disabled=true;b.textContent='…';mpErr('');const n=new Net();mpWire(n);
  try{const id=await n.join(code);MP.net=n;MP.on=true;MP.host=false;MP.me=id;MP.lobby=[];mpRenderLobby();mpView('room');n.toHost({t:'hello',...mpMe()});}
  catch(e){n.close();mpErr(e.message||'Could not join.');}
  b.disabled=false;b.textContent='JOIN';};
$('mpCode').addEventListener('input',e=>{e.target.value=cleanCode(e.target.value);});
$('mpCode').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')$('mpJoin').click();});
$('mpStart').onclick=()=>{initAudio();mpStartRound();};
$('mpShare').onclick=mpShareInvite;
$('mpBack').onclick=()=>{mpLeave();$('mp').classList.add('hidden');};

/* ---------- Multiplayer lobby (home server only) ----------
   Tap Multiplayer and you're put in a lobby with whoever else is waiting (up to 4). The first player hosts the
   room like "Play with friends" does; the others join it automatically. With 2 or more, a countdown starts and
   the round begins on its own, with computer players filling open spots. The server keeps the lobby list
   (/api/mm/*), and the start screen shows how many people are waiting. */
function qmShow(t){$('qmStatus').textContent=t;}
function qmStart(){if(!Cloud.on||QM.on)return;initAudio();
  if(!cityOpen(cityId,true))pickCity('town');
  QM.on=true;QM.lobby=null;QM.view=null;QM.going=false;QM.lastJoin='';$('qmErr').textContent='';
  $('qmGo').classList.add('hidden');qmShow('Finding players…');$('qmList').innerHTML='';$('qm').classList.remove('hidden');
  Cloud.mmJoin(mpMe().name,myColor).then(qmUpdate).catch(e=>{$('qmErr').textContent=e.message;});
  clearInterval(QM.timer);QM.timer=setInterval(qmPoll,1500);}
function qmStop(leave){QM.on=false;clearInterval(QM.timer);$('qm').classList.add('hidden');if(leave){Cloud.mmLeave();mpLeave();}}
function qmPoll(){if(!QM.on||!QM.lobby||QM.busy)return;
  const extra={};if(MP.on&&MP.host&&MP.net)extra.code=MP.net.code;
  Cloud.mmPoll(QM.lobby,extra).then(qmUpdate).catch(()=>{});}
function qmUpdate(v){if(!QM.on||!v||QM.going)return;
  if(v.gone){Cloud.mmJoin(mpMe().name,myColor).then(qmUpdate).catch(()=>{});return;}   // dropped out: get back in line
  QM.view=v;QM.lobby=v.lobby;
  QM.startAt=v.startIn!=null?performance.now()+v.startIn:0;
  // the host makes the game room; everyone else joins it
  if(v.host&&!(MP.on&&MP.host)&&!QM.busy){QM.busy=true;if(MP.on)mpLeave();const n=new Net();mpWire(n);
    n.host().then(()=>{MP.net=n;MP.on=true;MP.host=true;MP.me='host';MP.lobby=[{id:'host',...mpMe()}];QM.busy=false;qmPoll();})
      .catch(()=>{n.close();QM.busy=false;$('qmErr').textContent='Could not make a game room. Check the internet connection.';});}
  else if(!v.host&&v.code&&v.code!==QM.lastJoin&&!QM.busy){QM.busy=true;QM.lastJoin=v.code;if(MP.on)mpLeave();const n=new Net();mpWire(n);
    n.join(v.code).then(id=>{MP.net=n;MP.on=true;MP.host=false;MP.me=id;MP.lobby=[];n.toHost({t:'hello',...mpMe()});QM.busy=false;})
      .catch(()=>{n.close();QM.busy=false;QM.lastJoin='';});}
  qmRender();}
function qmRender(){const v=QM.view;if(!v)return;
  $('qmList').innerHTML=v.players.map(p=>`<div class="${p.you?'me':''}"><span><span class="dot" style="background:${esc(p.color)}"></span>${esc(p.name)}</span><span>${p.you?'you':p.host?'host':''}</span></div>`).join('')+
    Array.from({length:v.max-v.players.length},()=>'<div class="empty"><span>Looking for players…</span></div>').join('');
  const n=v.players.length,left=QM.startAt?Math.max(0,Math.ceil((QM.startAt-performance.now())/1000)):null;
  qmShow(n<2?'Waiting for more players…':left>0?'Starting in '+left+'…':'Starting!');
  $('qmGo').classList.toggle('hidden',!(v.host&&MP.on&&MP.host));
  $('qmNote').textContent=v.host?'Open spots are filled with computer players.':'The game starts by itself. Get ready!';
  // the host starts the round when the countdown ends (giving everyone's phone a moment to connect)
  if(v.host&&MP.on&&MP.host&&n>=2&&left===0&&!QM.going){const ready=MP.lobby.length>=n;
    if(ready||performance.now()-QM.startAt>6000)qmGo();}}
function qmGo(){if(!(MP.on&&MP.host)||QM.going)return;QM.going=true;$('mpBots').checked=true;
  Cloud.mmPoll(QM.lobby,{started:true}).catch(()=>{});mpStartRound();}
setInterval(()=>{if(QM.on)qmRender();},500);
$('qmGo').onclick=()=>qmGo();
$('qmBack').onclick=()=>qmStop(true);
$('qmFriend').onclick=()=>{qmStop(true);mpOpen();};
// start screen: "N players want to play!" while someone is waiting in a lobby
function qmBanner(){if(!Cloud.on||QM.on||state!=='menu'||$('menu').classList.contains('hidden'))return;
  Cloud.mmStatus().then(r=>{const n=r.waiting|0,b=$('qmBanner');b.classList.toggle('hidden',!n);
    $('qmBannerT').textContent=n===1?'1 player wants to play!':n+' players want to play!';}).catch(()=>{});}
setInterval(qmBanner,5000);
$('qmBanner').onclick=()=>$('mpBtn').onclick();
addEventListener('pagehide',()=>{if(MP.net)MP.net.close();});
{const j=new URLSearchParams(location.search).get('join');if(j&&!BG)mpOpen(j);}

menuBackdrop();cam.D=targetD(55);
RAPIER.init().then(()=>{physReady=true;$('play').disabled=false;$('play').textContent='PLAY!';menuStep($('menu').dataset.step);}).catch(()=>{$('play').textContent='Physics failed to load — try reloading';});
requestAnimationFrame(frame);
window.__t={get holes(){return holes},get player(){return player},get objs(){return objs},get q(){return qLevel},renderer,setLevel,lvPts,get spawned(){return spawnedCount},mkx:(...q)=>{const o=mk(...q);return o},rebuild:()=>buildInstances(),gcv,get RG(){return RG},get cam(){return cam},get geo(){return CITYGEO},get lots(){return LOTS},physReset(){physReset()},get active(){return active},get world(){return world},tick(n){for(let i=0;i<n;i++)update(1/60);},getGeo,star:()=>STAR,get mp(){return MP},setTime(v){timeLeft=v}};
