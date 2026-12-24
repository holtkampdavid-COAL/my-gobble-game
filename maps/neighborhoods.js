// The first two entries are always the guided school and church. Each key is
// permanent because a player's sticker book can outlive a map update.
import edison from './edison.js?v=42';
import sauganash from './sauganash.js?v=42';
import wildwood from './wildwood.js?v=42';
import {school, parish, hall, offices, store, lodge, court, gas, historic, trainStop,
  engine, chapel, pavilion, tower, memorial, playground, puttingGreen, fountain,
  ballpark, trailGate} from './models.js?v=42';

const red='#bb3034',blue='#165499',green='#00764b',orchid='#934187',orange='#cc501b',navy='#25355a';
const avenue=-.66, west=-Math.PI/2, east=Math.PI/2, north=Math.PI;
function places(rows){
  return rows.map(([key,name,x,y,yaw,model])=>({key,name,x,y,yaw,...model}));
}

export const neighborhoods={
  juliana:{
    area:'Edison Park',team:'SJ Trojans',logo:'sj.png',hint:'Find the church and Metra station!',
    geo:edison,spawn:[2415,1703],station:'epMetra',
    parking:[[2435,1489,58,103,.02],[2632,1547,101,55,.03]],
    places:places([
      ['sjSchool','St. Juliana School',2403,1610,.025,school('SJ',green,'sj')],
      ['sjChurch','St. Juliana Church',2581,1641,west+.03,parish('sj')],
      ['sjGym','St. Juliana Gym',2447,1541,.02,hall('SJ GYM',green)],
      ['sjRectory','St. Juliana Rectory',2270,1640,.02,historic],
      ['epMetra','Edison Park Metra',1556,3447,avenue,trainStop('EDISON PARK')],
      ['epEbinger','Ebinger Elementary',2648,3010,0,school('EBINGER',blue)],
      ['epStock','Stock School',2057,764,0,school('STOCK',green)],
      ['epBrooks','Brooks Park Fieldhouse',3098,2033,west,lodge],
      ['epPioneer','Pioneer Mini Golf',3276,1992,0,puttingGreen],
      ['epHouse','Edison Park Fieldhouse',1615,3157,avenue,lodge],
      ['epMonument','Monument Park',1558,3576,avenue,memorial],
      ['epTurzak','Turzak House',2235,2093,0,historic],
      ['epSPC','St. Paul of the Cross',306,2233,.03,chapel],
      ['epPaul','St. Paul School',205,2214,.03,school('SPC',red)],
      ['epMethodist','Edison Park Methodist',1931,3206,.04,chapel],
      ['epFresh','EP Fresh Market',1493,3054,avenue,store('EP FRESH',green,'🥦',true)],
      ['epDeli','Tony’s Italian Deli',1749,3390,avenue,store('TONY’S',green,'🥪')],
      ['epNews','Kaage Newsstand',1790,3417,avenue,store('KAAGE',navy,'📰')],
      ['epMoretti','Moretti’s',1638,3401,avenue,store('MORETTI’S',red,'🍕')],
      ['epTouche','Café Touché',1710,3252,avenue,store('TOUCHÉ',navy,'🥐')],
      ['epSoup','Soup & Scoops',1703,3483,avenue,store('SCOOPS',orchid,'🍦')],
      ['epZia','Zia’s Trattoria',1861,3395,avenue,store('ZIA’S',red,'🍝')],
      ['epNicks','Nick’s Drive-In',3132,1562,west,store('NICK’S',red,'🍔')],
      ['epPizza','Mug’s Pizza & Ribs',3130,1510,west,store('MUG’S',green,'🍕')],
      ['epOberweis','Oberweis',184,1971,avenue,store('OBERWEIS',red,'🍨')],
      ['epPancake','Original Pancake House',145,2043,avenue,store('PANCAKES',orange,'🥞')],
      ['epPets','Niles Animal Hospital',3671,1293,avenue,store('PETS',blue,'🐾')],
      ['epMarket','Whole Foods Park Ridge',546,1829,avenue,store('WHOLE FOODS',green,'🍎',true)],
      ['epFountain','Veterans Memorial Fountain',3916,1706,0,fountain],
      ['epDonut','Touhy Dunkin’',3130,1712,north,store('DUNKIN’',orange,'🍩')]
    ])
  },
  queens:{
    area:'Sauganash',team:'Queens Saints',logo:'qas.webp',hint:'Find the basilica and bike trail!',
    geo:sauganash,spawn:[2047,1970],parking:[[1991,1844,111,153,-.55]],
    fairways:[[3270,986,345,70,.19],[3959,1099,401,83,-.35],[3667,1340,462,76,.14],[3410,1200,231,60,-.12],[4060,829,340,70,.12]],
    places:places([
      ['qasSchool','Queen of All Saints School',2137,2045,-.55,school('QAS',blue,'qas')],
      ['qasBasilica','Queen of All Saints Basilica',2149,1914,Math.PI-.55,parish('qas')],
      ['qasGym','QAS Gym',2063,2063,-.55,hall('QAS GYM',blue)],
      ['qasHouse','QAS Rectory',2218,1954,-.55,historic],
      ['saSchool','Sauganash Elementary',1934,2670,0,school('SAUGANASH',green)],
      ['saChurch','Sauganash Community Church',2510,2980,north,chapel],
      ['saRichard','St. Richard’s Church',647,1548,north,chapel],
      ['saPark','Sauganash Park Fieldhouse',3261,3292,.15,lodge],
      ['saTrail','Sauganash Trail',3092,1932,-.22,trailGate],
      ['saPlay','DeJulio Playlot',881,2750,0,playground],
      ['saRowell','Rowell Park',715,841,0,playground],
      ['saBilly','Billy Caldwell Clubhouse',408,2441,.45,pavilion],
      ['saGreen','Caldwell Practice Green',364,2448,0,puttingGreen],
      ['saCountry','Bryn Mawr Country Club',3701,880,.1,lodge],
      ['saCourtTennis','Sauganash Park Courts',3188,3165,.15,court],
      ['saEagle','Eagle Park',419,1530,.2,playground],
      ['saEast','Edens East',1521,2285,.04,offices('EDENS EAST','#c6a87b',6)],
      ['saAlliance','Polish National Alliance',1534,2517,east,offices('PNA','#b66a48',3)],
      ['saCare','Endeavor Immediate Care',1706,2432,west,store('CARE',blue,'🏥')],
      ['saMarket','Whole Foods Sauganash',1597,2785,east,store('WHOLE FOODS',green,'🍎',true)],
      ['saCoffee','Peterson Starbucks',3725,2929,0,store('COFFEE',green,'☕')],
      ['saChai','Chai Asian Bistro',1720,2886,0,store('CHAI',red,'🍜')],
      ['saEdens','East of Edens',1576,1538,north,store('EAST OF EDENS',blue,'🥙')],
      ['saFast','Eden’s Fast Food',1689,2669,west,store('EDEN’S',red,'🍟')],
      ['saGas','Devon Mobil',1708,1443,0,gas],
      ['saTower','Executive Towers',1694,3110,west,offices('EXECUTIVE','#789bb2',7)],
      ['saWintrust','Wintrust Bank',3161,2969,north,offices('WINTRUST','#da9664',2)],
      ['saSubs','Jersey Mike’s',4119,2823,0,store('SUBS',blue,'🥪')],
      ['saDonut','Peterson Dunkin’',4117,2852,0,store('DUNKIN’',orange,'🍩')],
      ['saJoong','Joong Boo Market',4010,3526,west,store('JOONG BOO',red,'🍚',true)],
      ['saCourt','Regal Court',1577,1316,east,offices('REGAL COURT','#ce8a64',4)]
    ])
  },
  smow:{
    area:'Wildwood',team:'SMOW Knights',logo:'smow.png',hint:'Find the church and Leaning Tower!',
    geo:wildwood,spawn:[1420,1787],station:'wwMetra',
    parking:[[1425,1710,69,55,.56],[1526,1551,43,79,.56],
      [2570,1100,164,95,0],[3120,1130,177,95,0],[3470,1360,122,105,0],[3650,1270,150,92,0]],
    places:places([
      ['smowSchool','St. Mary of the Woods School',1434,1620,.56,school('SMOW',blue,'smow')],
      ['smowChurch','St. Mary of the Woods Church',1517,1672,west+.56,parish('smow')],
      ['smowGym','SMOW Gym',1370,1639,.56,hall('KNIGHTS',blue)],
      ['smowRectory','SMOW Rectory',1580,1640,.56,historic],
      ['wwSchool','Wildwood Elementary',1319,1838,.56,school('WILDWOOD',green)],
      ['wwHouse','Wildwood Fieldhouse',1189,1633,.56,lodge],
      ['wwField','Hank Schueler Field',1029,1706,.56,ballpark],
      ['wwMemorial','Wildwood Veterans Memorial',1171,1650,.56,memorial],
      ['wwPlay','Wildwood Playground',1231,1763,.56,playground],
      ['wwCourt','Wildwood Tennis Court',1263,1920,.56,court],
      ['wwTower','Leaning Tower of Niles',568,814,0,tower],
      ['wwBunker','Bunker Hill Grove 2',518,2471,.35,pavilion],
      ['wwGrove','Bunker Hill Grove 1',620,2749,-.15,pavilion],
      ['wwMusic','Northside Music Academy',2296,2554,-.55,store('MUSIC',orchid,'🎶')],
      ['wwChurch','Edgebrook Community Church',2376,2500,-.55,chapel],
      ['wwMetra','Edgebrook Metra',3124,3413,-1.2,trainStop('EDGEBROOK')],
      ['wwEngine','Engine 79',3090,3564,-1.2,engine],
      ['wwEdgebrook','Edgebrook Park Fieldhouse',3885,3354,0,lodge],
      ['wwCycle','Edgebrook Cycle',3542,3430,0,store('CYCLE',orange,'🚲')],
      ['wwFoods','Happy Foods',3588,3580,north,store('HAPPY FOODS',red,'🍎',true)],
      ['wwCrossing','Village Crossing Cinema',3311,1351,0,store('CINEMA 18',red,'🍿',true)],
      ['wwBooks','Barnes & Noble',3580,1029,0,store('BOOKS',green,'📚',true)],
      ['wwChuck','Chuck E. Cheese',3674,1141,0,store('PIZZA & GAMES',orchid,'🕹️')],
      ['wwBest','Best Buy',3336,1203,north,store('BEST BUY',blue,'📺',true)],
      ['wwJewel','Jewel-Osco',2731,1099,north,store('JEWEL',red,'🛒',true)],
      ['wwSwim','Bear Paddle Swim School',2705,1341,0,hall('SWIM',blue)],
      ['wwPizza','Blaze Pizza',2482,772,0,store('BLAZE',orange,'🍕')],
      ['wwGarden','Meinke Garden Center',2269,1048,north,store('MEINKE',green,'🌻')],
      ['wwFree','Edgebrook Free Church',936,960,north,chapel],
      ['wwFair','Fairview South School',4248,1404,west,school('FAIRVIEW',navy)]
    ])
  }
};
export const newPlaces=Object.values(neighborhoods).flatMap(map=>map.places);
