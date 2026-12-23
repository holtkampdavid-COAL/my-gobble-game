// Selection is independent of the map. Colors are also the identifiers in the
// existing multiplayer protocol, including games joined from invite links.
export const schools=[
  {id:'ic',short:'IC',name:'Immaculate Conception',team:'Cowboy',color:'#3a86ff',light:'#86eaff',dark:'#054aba'},
  {id:'juliana',short:'SJ',name:'St. Juliana',team:'Trojan',color:'#0db757',light:'#83ff87',dark:'#006939'},
  {id:'queens',short:'Queens',name:'Queen of All Saints',team:'Saint',color:'#ffdb18',light:'#fff784',dark:'#eb8b04'},
  {id:'smow',short:'SMOW',name:'St. Mary of the Woods',team:'Knight',color:'#89dcff',light:'#ecfdff',dark:'#318ed9'}
];
export const schoolOf=color=>schools.find(s=>s.color===color)||schools[0];

export function computerPlayers(players){
  return schools.filter(s=>!players.some(p=>p.color===s.color))
    .map(s=>({id:'bot-'+s.id,name:s.short+' '+s.team,color:s.color,bot:true}));
}

// Reserve every distinct choice before assigning spare mascots to duplicates.
// If two friends want the same school, each keeps it on their own screen.
export function schoolRoster(players,me){
  const owners=new Map();
  for(const p of players){
    if(!owners.has(p.color)||p.id===me)owners.set(p.color,p);
  }
  const free=schools.filter(s=>!owners.has(s.color));
  return players.map(p=>{
    if(owners.get(p.color)===p&&schools.some(s=>s.color===p.color))return p;
    return {...p,color:free.shift().color};
  });
}

// Shared vector portraits for the picker, the avatar and phones using Canvas.
function portrait(s){
  if(s.id==='ic')return './img/ic-cowboy.webp';
  const gold='url(#gold)',steel='url(#steel)',body='url(#body)',ink='#10183e';
  const helmets={
    juliana:`<path fill="#d51a3b" d="M65 57Q38 32 61 13Q80 -4 124 5Q160 12 184 43L164 43L171 60L141 48L111 37L88 62Z"/>
      <path fill="none" stroke="#ff6960" stroke-width="6" d="M64 33Q78 4 127 17M87 11L82 23M111 11L112 24"/>
      <path fill="${gold}" d="M44 85L45 72Q48 32 100 32Q152 32 155 72L157 85L141 117L140 74L60 74L59 117Z"/>
      <path fill="${body}" d="M96 32Q91 55 91 71L100 96L109 71L104 32Z"/>
      <path fill="${gold}" d="M37 64Q66 50 100 68Q134 50 163 64L162 79Q129 68 100 86Q71 68 38 79Z"/>`,
    queens:`<g transform="translate(0 -1) scale(1 .9)"><ellipse cx="100" cy="31" rx="72" ry="17" fill="none" stroke="${ink}" stroke-width="13"/>
      <ellipse cx="100" cy="31" rx="72" ry="17" fill="none" stroke="#ffdc26" stroke-width="6"/>
      <path fill="#133d86" stroke-width="9" d="M100 5Q77 31 93 49C69 13 41 47 67 64Q66 43 89 60L74 76L94 69L100 82L106 69L126 76L111 60Q134 43 133 64C159 47 131 13 107 49Q123 31 100 5Z"/>
      <path fill="${gold}" stroke-width="1" d="M100 5Q77 31 93 49C69 13 41 47 67 64Q66 43 89 60L74 76L94 69L100 82L106 69L126 76L111 60Q134 43 133 64C159 47 131 13 107 49Q123 31 100 5Z"/>
      <rect x="81" y="54" width="38" height="9" rx="4" fill="#fff095" stroke-width="3"/></g>`,
    smow:`<path fill="${body}" d="M92 43Q82 -7 144 6L166 22L145 23L157 39Q130 18 108 45Z"/>
      <path fill="${steel}" d="M40 82Q36 32 100 30Q164 32 160 82L144 110L141 72H59L56 110Z"/>
      <path fill="${body}" d="M40 57L100 36L160 57L154 70L100 81L46 70Z"/>
      <path fill="none" stroke-linecap="round" d="M68 56L70 68M84 51L85 70M100 46V73M116 51L115 70M132 56L130 68"/>
      <circle fill="${gold}" cx="42" cy="64" r="8"/><circle fill="${gold}" cx="158" cy="64" r="8"/>`
  };
  const eye=`<ellipse cx="74" cy="88" rx="23" ry="22" fill="white"/><circle cx="82" cy="88" r="12" fill="${ink}"/>
    <circle cx="86" cy="85" r="5" fill="white" stroke="none"/><circle cx="86" cy="94" r="2" fill="white" stroke="none"/>
    <path fill="${body}" d="M49 73Q52 51 91 70Q105 84 87 82Q59 70 49 73Z"/>`;
  const svg=`<svg viewBox="0 0 200 200" width="320" height="320" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="body" x2="0" y2="1"><stop stop-color="${s.light}"/><stop offset=".42" stop-color="${s.color}"/><stop offset="1" stop-color="${s.dark}"/></linearGradient>
      <linearGradient id="gold" x2=".2" y2="1"><stop stop-color="#fffabd"/><stop offset=".48" stop-color="#ffbd23"/><stop offset="1" stop-color="#ce5809"/></linearGradient>
      <linearGradient id="steel" x2=".7" y2="1"><stop stop-color="white"/><stop offset=".6" stop-color="#c5e3f3"/><stop offset="1" stop-color="#5975ad"/></linearGradient>
    </defs>
    <g stroke="${ink}" stroke-width="4" stroke-linejoin="round">
      <ellipse cx="100" cy="140" rx="86" ry="57" fill="${body}"/>
      <ellipse cx="100" cy="139" rx="68" ry="35" fill="#450721"/>
      <path d="M59 165Q70 124 101 143Q135 125 141 165Q100 181 59 165" fill="#ff3960" stroke="none"/>
      <path fill="#fff" stroke-width="1" d="M47 119L62 112L62 134Z M70 109L89 106L83 125Z M110 106L130 109L118 125Z M139 112L154 119L139 134Z M58 166L67 151L71 171Z M129 171L135 151L142 166Z"/>
      <path d="M73 155Q78 146 88 150" fill="none" stroke-linecap="round" stroke="#ff96b6" stroke-width="6"/>
      <path fill="none" stroke="#fff" stroke-opacity=".86" stroke-width="6" stroke-linecap="round" d="M26 137L29 148M37 160L44 166M61 175Q87 187 117 181M134 178Q165 166 171 149"/>
      ${eye}<g transform="translate(200 0) scale(-1 1)">${eye}</g>${helmets[s.id]}
    </g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
for(const s of schools)s.image=portrait(s);
