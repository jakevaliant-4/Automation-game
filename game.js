/* Throughput — game logic and screens. UI is composed from design/ui.js; see .claude/skills/throughput-design. */
(()=>{
'use strict';
let W=24,H=15;const T=40;
const DX=[1,0,-1,0],DY=[0,1,0,-1];
const ITEMS={
  ironOre:{name:'Iron Ore',color:'#8f9cab',shape:'rock',value:1},
  copperOre:{name:'Copper Ore',color:'#c8743a',shape:'rock',value:1},
  quartz:{name:'Quartz',color:'#d8ccff',shape:'crystal',value:1},
  plate:{name:'Iron Plate',color:'#dfe6ea',shape:'square',value:3},
  wire:{name:'Copper Wire',color:'#ff9f43',shape:'coil',value:3},
  glass:{name:'Glass',color:'#7fdbff',shape:'diamond',value:4},
  gear:{name:'Gear',color:'#b8c4cc',shape:'gear',value:9},
  circuit:{name:'Circuit',color:'#3ccf7e',shape:'chip',value:14},
  lens:{name:'Lens',color:'#74b9ff',shape:'lens',value:16},
  motor:{name:'Motor',color:'#ff7a59',shape:'hex',value:36},
  optic:{name:'Optic Array',color:'#b39dff',shape:'hex2',value:40},
  robot:{name:'Robot',color:'#ffd166',shape:'star',value:110},
  frame:{name:'Frame',color:'#c9a46a',shape:'hex',value:12},
  battery:{name:'Battery',color:'#9be15d',shape:'hex',value:14},
  drone:{name:'Drone',color:'#ff9ecb',shape:'hex2',value:90},
  pack1:{name:'Basic Data',color:'#ff6b6b',shape:'pack',value:6},
  pack2:{name:'Logic Data',color:'#4cd47c',shape:'pack',value:30},
  pack3:{name:'Optic Data',color:'#5aa8ff',shape:'pack',value:90},
};
// Rates are chosen so ratios are whole numbers: drill 30/min, plate & wire smelter 60/min (= 2 drills), glass smelter 30/min (= 1 drill).
const SMELT={ironOre:{out:'plate',time:1.0},copperOre:{out:'wire',time:1.0},quartz:{out:'glass',time:2.0}};
const SMELT_OF={plate:'ironOre',wire:'copperOre',glass:'quartz'};
// 1-2 inputs for parts and mid tiers; only the top tier (drone, robot, Optic Data) takes 3.
const RECIPES={ // per assembler: gear/circuit/frame 30/min, battery 20, lens/motor/optic 15, drone 10, robot 7.5
  gear:{in:{plate:2},time:2},
  circuit:{in:{plate:1,wire:2},time:2},
  lens:{in:{glass:2,wire:1},time:4},
  frame:{in:{plate:2,gear:1},time:2},
  battery:{in:{wire:1,glass:1},time:3},
  motor:{in:{gear:1,circuit:1},time:4},
  optic:{in:{lens:1,circuit:1},time:4},
  drone:{in:{motor:1,battery:1,frame:1},time:6},
  robot:{in:{motor:1,optic:1,frame:1},time:8},
  pack1:{in:{plate:1,wire:1},time:2},
  pack2:{in:{pack1:1,circuit:1},time:4},
  pack3:{in:{pack2:1,lens:1,motor:1},time:6},
};
const PACKS=['pack1','pack2','pack3'];
const ALL_RECIPES=Object.keys(RECIPES).filter(k=>!PACKS.includes(k));
const ORE={iron:'ironOre',copper:'copperOre',quartz:'quartz'};
const ORE_ITEMS=['ironOre','copperOre','quartz'];
const TOOLS=[
  {id:'belt',name:'Belt',key:'1',cost:1},
  {id:'miner',name:'Drill',key:'2',cost:10},
  {id:'smelter',name:'Smelter',key:'3',cost:20},
  {id:'assembler',name:'Assembler',key:'4',cost:40},
  {id:'splitter',name:'Splitter',key:'5',cost:6},
  {id:'tunnel',name:'Tunnel',key:'6',cost:8},
  {id:'storage',name:'Storage',key:'7',cost:15},
  {id:'depot',name:'Depot',key:'8',cost:60},
  {id:'lab',name:'Lab',key:'9',cost:20},
  {id:'delete',name:'Remove',key:'X',cost:0},
  {id:'inspect',name:'Select',key:'Q',cost:0},
];
// Buildings cost items from the stockpile (refunded in full on removal). Everything delivered to the hub joins the stockpile.
const BCOST={belt:{ironOre:1},miner:{ironOre:6},smelter:{ironOre:8},assembler:{plate:10,wire:6},splitter:{plate:4},tunnel:{plate:4,wire:2},
  storage:{plate:10},depot:{plate:10,gear:5},lab:{plate:12,wire:8}};
const costN=t=>Object.values(BCOST[t]||{}).reduce((a,b)=>a+b,0);
const COST=Object.fromEntries(Object.keys(BCOST).map(k=>[k,costN(k)]));
const canAfford=c=>Object.entries(c).every(([k,n])=>(S.stock[k]||0)>=n);
const missing=c=>{const e=Object.entries(c).find(([k,n])=>(S.stock[k]||0)<n);return e&&[e[0],e[1]-(S.stock[e[0]]||0)];};
function payC(c,m){for(const k in c)S.stock[k]=(S.stock[k]||0)-c[k]*(m||1);}
function gainC(c,m){for(const k in c)S.stock[k]=(S.stock[k]||0)+c[k]*(m||1);}
const LAB_TIME=1.5,LAB_CAP=40;
const ALL_TOOLS=['belt','miner','smelter','assembler','splitter','tunnel','storage','delete','inspect'];
const STORE_CAP=60;
let CARRY=0,STEP_TOL=0;
const TUNNEL_RANGE=4, BGAP=.5; // belts hold items half a tile apart (2 per tile)
const TIERS=[[0,['plate','wire']],[2,['glass']],[3,['gear','circuit']],[5,['frame']],[6,['lens']],[8,['motor','battery']],[11,['optic']],[13,['drone']],[15,['robot']]];
const OBASE={plate:[12,3.2],wire:[12,3.2],glass:[10,4.5],gear:[8,6],circuit:[8,7],frame:[8,7],lens:[6,9],battery:[6,9],motor:[5,14],optic:[5,15],drone:[3,24],robot:[3,28]};
const MINER_TIME=2, MAX_ORDERS=3, HAND_T=.5; // hand mining: one ore every HAND_T seconds while held
const UPG=[
  {id:'belt',name:'Belt speed',desc:'+25% belt throughput'},
  {id:'miner',name:'Drill speed',desc:'+25% ore output'},
  {id:'machine',name:'Machine speed',desc:'+25% machine speed'},
];
function upgCostAt(lv){const c={pack1:8*(lv+1)};if(lv>=2)c.pack2=4*(lv-1);if(lv>=4)c.pack3=3*(lv-3);return c;}
const NEW_PIECE={ // shown behind (i) in briefings
  move:'Hold a building, then drag to <b>move</b> it.',
  lens:'<b>2 glass + wire</b>. Glass smelts at half speed.',
  motor:'<b>Gear + circuit</b>. The first machine part.',
  optic:'<b>Lens + circuit</b>.',
  battery:'<b>Wire + glass</b>.',
  robot:'<b>Motor + optic + frame</b>. Feed three sides.',
  big:'Bigger maps: <b>drag</b> with Select to pan, <b>pinch</b> to zoom.',
  stock:'Every building costs items. Every delivery <b>refills</b> the stockpile.',
  pack1:'<b>Plate + wire</b> in an assembler. Feeds labs.',
  pack2:'<b>Basic Data + circuit</b>. Second-tier research.',
  pack3:'<b>Logic + lens + motor</b>. Top-tier research.',
  drone:'<b>Motor + battery + frame</b>. Three belts in.',
  depot:'Takes deliveries like the hub. Put it <b>next to the ore</b>.',
  dig:'Hold a bare ore tile to <b>dig</b> by hand.',
  miner:'Place on ore. Drag from it to aim the <b>arrow</b>.',
  assembler:'Combines parts into one <b>recipe</b>.',
  splitter:'Shares items out its other sides. Full machines are skipped.',
  filter:'Tap a splitter, then set an item per side. Others share the <b>Any</b> sides.',
  tunnel:'Two tunnels, same direction, up to <b>4 tiles</b> apart.',
  storage:'Holds <b>60</b> items and releases them when there is room.',
};

// ---------- long haul ----------
const LH={W:42,H:42,P:6};
const UPKEEP={miner:1,smelter:2,assembler:4,splitter:.5,tunnel:.5,sorter:.5,depot:2}; // $ per minute
// Research tree: choose a project, then feed research packs into Labs to complete it.
const RESEARCH=[
  {id:'splitter',name:'Splitters',desc:'Share and filter belts',cost:{pack1:10},req:[],tier:0,col:0},
  {id:'quartz',name:'Quartz smelting',desc:'Quartz → glass',cost:{pack1:10},req:[],tier:0,col:1},
  {id:'circuit',name:'Circuits',desc:'Plate + 2 wire · unlocks Logic Data (Basic + circuit)',cost:{pack1:15},req:[],tier:0,col:2},
  {id:'tunnel',name:'Tunnels',desc:'Pass under anything',cost:{pack1:20},req:['splitter'],tier:1,col:0},
  {id:'lens',name:'Lenses & batteries',desc:'Lens: 2 glass + wire · Battery: wire + glass',cost:{pack1:20,pack2:10},req:['quartz','circuit'],tier:1,col:1},
  {id:'motor',name:'Motors',desc:'Gear + circuit',cost:{pack1:20,pack2:10},req:['circuit'],tier:1,col:2},
  {id:'storage',name:'Storage bins',desc:'Buffer 60 items',cost:{pack1:25},req:['tunnel'],tier:2,col:0},
  {id:'optic',name:'Optic arrays',desc:'Lens + circuit · unlocks Optic Data (Logic + lens + motor)',cost:{pack2:20,pack3:5},req:['lens','motor'],tier:2,col:1.5},
  {id:'depot',name:'Depots',desc:'Deliver from anywhere',cost:{pack1:40},req:['storage'],tier:3,col:0},
  {id:'robot',name:'Robots & drones',desc:'Robot: motor + optic + frame · Drone: motor + battery + frame',cost:{pack2:30,pack3:20},req:['optic'],tier:3,col:1.5},
];
const MILESTONES=[
  {item:'plate',n:50,bonus:{plate:15,wire:10},msg:'Lights are on at Kessa Station. Head office wants wire next.'},
  {item:'wire',n:50,bonus:{plate:20,wire:15},msg:'Copper is flowing. Research quartz smelting when you can; the survey crews need glass.'},
  {item:'glass',n:30,bonus:{plate:30,wire:20,pack1:5},msg:'Glass is moving. Assemblers are next on the research list.'},
  {item:'gear',n:40,bonus:{plate:40,wire:30,pack1:10},msg:'The drill crews have gears again. Circuits are the next bottleneck.'},
  {item:'circuit',n:40,bonus:{plate:60,wire:40,pack1:15},msg:'Circuits online. You are running a proper factory now.'},
  {item:'lens',n:25,bonus:{plate:80,wire:60,pack2:5},msg:'The survey team found richer ore further out. Buy land to reach it.'},
  {item:'motor',n:20,bonus:{plate:100,wire:80,pack2:10},msg:'Motors for the haulers. Head office has started talking about robots.'},
  {item:'optic',n:15,bonus:{plate:150,wire:100,pack2:15},msg:'Optic arrays shipped. One step left before robots.'},
  {item:'robot',n:10,bonus:{plate:200,wire:150,pack3:10},msg:'The first robots are walking off the line. Now scale it.'},
  {item:'robot',n:100,bonus:{plate:500,wire:400,pack3:30},msg:'100 robots. Kessa Station is the best-run outpost in the company.'},
];
function lhTools(){return ['belt','miner','smelter','assembler','lab'].concat(['splitter','tunnel','storage','depot'].filter(t=>S.res.has(t)),['delete','inspect']);}
function lhRecipes(){const r=['gear','frame','pack1'];for(const k of ['circuit','lens','motor','optic','robot'])if(S.res.has(k))r.push(k);
  if(S.res.has('lens'))r.push('battery');if(S.res.has('robot'))r.push('drone');
  if(S.res.has('circuit'))r.push('pack2');if(S.res.has('optic'))r.push('pack3');return r;}
function lhCanMake(i){return i==='plate'||i==='wire'||(i==='glass'&&S.res.has('quartz'))||S.recipes.includes(i);}
const plotOf=(x,y)=>[Math.floor(x/LH.P),Math.floor(y/LH.P)];
function owns(x,y){if(S.mode!=='lh')return true;const [a,b]=plotOf(x,y);return S.owned.has(a+','+b);}
function buyable(a,b){if(S.owned.has(a+','+b))return false;return [[1,0],[-1,0],[0,1],[0,-1]].some(([u,v])=>S.owned.has((a+u)+','+(b+v)));}
const plotCost=()=>({plate:Math.round(15*Math.pow(1.4,S.bought)),wire:Math.round(8*Math.pow(1.4,S.bought))});
const fmtMoney=v=>v>=10000?(v/1000).toFixed(v>=100000?0:1)+'k':String(Math.floor(v));

// ---------- campaign ----------
// Maps are written in portrait coordinates (11 wide, 16 tall) and turned sideways on landscape screens.
// ---------- campaign: three worlds, each a chapter with its own size, look and tech tier ----------
// Maps are written in portrait coordinates and turned sideways on landscape screens.
const KT=['belt','miner','smelter','assembler','splitter','tunnel','storage'];           // Kessa IV tools
const KR=['gear','circuit','frame','lens'];                                               // Kessa IV recipes
const VR=KR.concat(['motor','battery','optic','pack1','pack2']);                          // + Vara
const HR=VR.concat(['drone','robot','pack3']);                                            // + Halcyon
const THEMES={
  desert:{g1:'#241a18',g2:'#281d1a',grid:'#33241f',rock:'#5a3b32',edge:'#80564a'},
  frost:{g1:'#18222c',g2:'#1b2631',grid:'#223140',rock:'#5d7385',edge:'#8aa3b6'},
};
const hubOf=(w,h)=>[Math.floor(w/2)-1,Math.floor(h/2)-1];
// scale a map drawn at dw×dh up to the world's size; ridges stay solid, patches grow with the area
function scaleMap(m,dw,dh,w,h){
  const fx=w/dw,fy=h/dh,cl=(v,n)=>Math.max(0,Math.min(n-1,v));
  return {patches:m.patches.map(([t,x,y,z])=>[t,cl(Math.round(x*fx),w),cl(Math.round(y*fy),h),Math.round(z*fx*fy)]),
    ridges:(m.ridges||[]).map(([x0,y0,x1,y1])=>[Math.floor(Math.min(x0,x1)*fx),Math.floor(Math.min(y0,y1)*fy),cl(Math.ceil((Math.max(x0,x1)+1)*fx)-1,w),cl(Math.ceil((Math.max(y0,y1)+1)*fy)-1,h)]),
    rocks:Math.round((m.rocks||0)*fx*fy)};
}
const ring=(cx,cy,rad,gaps)=>{const out=[];for(let y=Math.floor(cy-rad-1);y<=cy+rad+1;y++)for(let x=Math.floor(cx-rad-1);x<=cx+rad+1;x++){
  if(Math.abs(Math.hypot(x+.5-cx,y+.5-cy)-rad)>.6)continue;const a=Math.atan2(y+.5-cy,x+.5-cx);
  if(gaps.some(g=>Math.abs(Math.atan2(Math.sin(a-g),Math.cos(a-g)))<.3))continue;out.push([x,y,x,y]);}return out;};
// one outpost; design maps are scaled to the world size and get a starter iron + copper seam beside the hub
function outpost(world,name,brief,map,dw,dh,quota,newp){
  const W0=WORLD_DEF[world],w=W0.w,h=W0.h,m=dw===w&&dh===h?map:scaleMap(map,dw,dh,w,h),[hx,hy]=map.hub&&dw===w?map.hub:hubOf(w,h);
  const starter=world?[['iron',hx-3,hy+1,3],['copper',hx+5,hy+1,3]]:[];
  return Object.assign({world,name,brief,w,h,hub:[hx,hy],big:world>0,theme:W0.theme,stock:{},tools:W0.tools,recipes:W0.recipes,quota,
    patches:starter.concat(m.patches),ridges:m.ridges||[],rocks:m.rocks||0},newp?{newp}:{});
}
const WORLD_DEF=[
  {name:'Kessa IV',w:11,h:16,theme:null,tools:KT,recipes:KR,seed:4242,tag:'The basics',tech:['plate','wire','glass','gear','circuit','frame','lens'],newTools:['splitter','tunnel','storage']},
  {name:'Vara',w:13,h:19,theme:THEMES.desert,tools:KT.concat(['depot']),recipes:VR,seed:9191,tag:'Machines',tech:['motor','battery','optic','pack1','pack2'],newTools:['depot']},
  {name:'Halcyon',w:16,h:24,theme:THEMES.frost,tools:KT.concat(['depot']),recipes:HR,seed:3131,tag:'Automation',tech:['drone','robot','pack3'],newTools:[]},
];
const LEVELS=[
  // ---- Kessa IV · the basics: plates to circuits, frames and lenses ----
  Object.assign(outpost(0,'First Light','One iron seam. Drill, smelter, belt to the hub.',{patches:[['iron',2,2,5],['iron',8,13,4],['copper',9,3,3]],rocks:7},11,16,{plate:20},'miner'),{tools:['belt','miner','smelter'],recipes:[]}),
  Object.assign(outpost(0,'Copper Run','Plate and wire. Two ores, two lines.',{patches:[['iron',2,3,5],['copper',8,3,5],['copper',2,13,4],['iron',8,13,4]],rocks:9},11,16,{plate:25,wire:25}),{tools:['belt','miner','smelter'],recipes:[]}),
  Object.assign(outpost(0,'Gear Works','Gears eat two plates each. Feed them well.',{patches:[['iron',1,2,6],['iron',9,13,5],['copper',9,2,4],['quartz',1,14,3]],rocks:9},11,16,{gear:16},'assembler'),{tools:['belt','miner','smelter','assembler','splitter'],recipes:['gear']}),
  Object.assign(outpost(0,'Under the Ridge','Ridges split the map. Tunnel under them.',{patches:[['iron',2,1,5],['copper',8,1,5],['copper',2,14,4],['iron',8,14,4],['iron',1,6,3],['copper',9,9,3]],rocks:3,ridges:[[0,4,10,4],[0,12,10,12]]},11,16,{circuit:12},'tunnel'),{tools:['belt','miner','smelter','assembler','splitter','tunnel'],recipes:['gear','circuit']}),
  Object.assign(outpost(0,'Glassworks','Lenses need glass. Quartz smelts slowly.',{patches:[['quartz',2,13,5],['copper',9,13,4],['iron',1,2,5],['quartz',9,2,4]],rocks:10},11,16,{glass:16,lens:8},'lens'),{tools:['belt','miner','smelter','assembler','splitter','tunnel'],recipes:['gear','circuit','lens']}),
  outpost(0,'Sorting Line','One narrow pass. Mix, then sort with filters.',{hub:[4,11],patches:[['iron',2,1,6],['copper',8,1,6]],rocks:0,ridges:[[0,3,4,7],[6,3,10,7]]},11,16,{circuit:16,gear:12},'filter'),
  outpost(0,'Framework','Frames want gears and plates at once.',{patches:[['iron',1,2,6],['copper',9,2,5],['quartz',1,13,5],['copper',9,13,5],['iron',5,15,3]],rocks:10},11,16,{frame:16,lens:10},'storage'),
  outpost(0,'Kessa Prime','Everything Kessa makes, all at once.',{patches:[['iron',1,1,6],['iron',9,14,5],['copper',9,1,6],['copper',1,14,5],['quartz',1,7,4],['quartz',9,8,4]],rocks:8},11,16,{circuit:20,frame:16,lens:16}),
  // ---- Vara · machines: motors, batteries, optics and the first research data (13×19, pan + zoom) ----
  outpost(1,'Far Field','Ore at the edges. Depots save belts.',{patches:[['iron',1,0,6],['copper',9,0,5],['iron',9,15,6],['copper',1,15,4]],rocks:16},11,16,{motor:16,frame:16,circuit:12},'depot'),
  outpost(1,'Logic Grid','Basic data, then logic data on top.',{patches:[['iron',1,2,6],['copper',9,2,5],['iron',9,13,5],['copper',1,13,5]],rocks:10},11,16,{pack2:16,motor:10,frame:10},'pack2'),
  outpost(1,'Cold Glass','Two tiny quartz seams, far apart.',{patches:[['quartz',0,0,3],['quartz',10,15,3],['copper',9,1,5],['iron',1,14,5],['copper',1,8,3]],rocks:12},11,16,{optic:14,motor:10,frame:12},'optic'),
  outpost(1,'The Canyon','Two thick walls. Tunnel out for glass.',{patches:[['quartz',1,1,5],['copper',9,1,5],['iron',5,1,3],['iron',1,14,5],['copper',9,14,4],['quartz',5,14,3]],rocks:4,ridges:[[0,3,10,4],[0,11,10,12]]},11,16,{battery:24,motor:16,optic:10,frame:12},'battery'),
  outpost(1,'Thin Seams','Every patch is small. Spread out.',{patches:[['iron',1,1,3],['iron',9,14,3],['iron',1,12,3],['copper',9,1,3],['copper',5,15,3],['copper',8,4,3],['quartz',1,5,3],['quartz',9,10,3]],rocks:14},11,16,{optic:18,battery:18,motor:14,frame:12}),
  outpost(1,'Data Spine','Logic data and motors share circuits.',{patches:[['iron',1,1,6],['copper',9,1,6],['quartz',1,14,5],['iron',9,14,5],['copper',5,15,3]],rocks:8},11,16,{pack2:24,motor:16,optic:12,frame:12}),
  outpost(1,'Split World','Copper east, quartz west. Cross the wall.',{patches:[['iron',1,1,5],['quartz',1,14,5],['quartz',2,5,3],['copper',9,1,6],['copper',9,14,5],['iron',9,11,3]],rocks:6,ridges:[[5,0,5,5],[5,11,5,15]]},11,16,{battery:30,optic:24,motor:20,frame:14}),
  outpost(1,'Vara Core','Everything Vara makes. Narrow gates.',{patches:[['iron',1,1,5],['copper',9,1,5],['quartz',5,1,3],['iron',9,14,5],['copper',1,14,5],['quartz',5,14,3]],rocks:8,ridges:[[0,4,3,4],[7,4,10,4],[0,11,3,11],[7,11,10,11]]},11,16,{pack2:40,optic:30,motor:30,battery:30,frame:16}),
  // ---- Halcyon · automation: drones, robots, top research (16×24) ----
  outpost(2,'Frost Shelf','Ice floes everywhere. Drones first.',{rocks:26,patches:[['iron',1,1,7],['copper',11,1,6],['iron',11,17,7],['copper',1,17,6],['quartz',6,0,4]]},13,19,{drone:14,optic:24,pack2:24,battery:20},'drone'),
  outpost(2,'Glass Crater','A crater wall. Quartz waits outside.',{rocks:6,ridges:ring(6.5,10.5,5.3,[0,Math.PI]),patches:[['quartz',0,0,7],['quartz',12,19,7],['copper',12,0,5],['iron',0,19,6],['iron',6,1,4]]},13,20,{robot:12,drone:10,battery:30,motor:20},'robot'),
  outpost(2,'Redwater','A rock river. Tunnel to the far bank.',{rocks:8,ridges:[[0,14,4,15],[5,15,9,16],[10,14,13,15]],patches:[['iron',1,1,6],['copper',12,1,6],['quartz',1,19,6],['iron',12,19,6],['copper',6,19,4]]},14,21,{pack3:12,drone:10,optic:20},'pack3'),
  outpost(2,'Archipelago','Islands of rock. Weave between them.',{rocks:34,ridges:[[2,5,3,6],[9,4,10,5],[1,14,2,15],[11,15,12,16],[5,17,6,18],[7,2,8,3]],patches:[['iron',0,0,6],['copper',13,0,6],['quartz',0,21,6],['iron',13,21,6],['copper',6,21,4]]},14,22,{drone:20,robot:10,motor:30,frame:24}),
  outpost(2,'Fault Lines','Four faults, one gap each.',{rocks:8,ridges:[[0,4,11,4],[13,4,14,4],[0,7,1,7],[3,7,14,7],[0,15,11,15],[13,15,14,15],[0,18,1,18],[3,18,14,18]],patches:[['iron',1,1,6],['copper',13,1,6],['quartz',7,5,3],['quartz',1,21,6],['iron',13,21,6],['copper',7,16,3]]},15,23,{robot:18,drone:16,pack3:8}),
  outpost(2,'Labyrinth','Corridors. Plan the long way round.',{rocks:6,ridges:[[3,0,3,18],[12,5,12,23],[4,4,10,4],[5,19,11,19]],patches:[['iron',0,0,7],['copper',15,23,7],['quartz',0,23,5],['iron',15,0,5],['copper',7,1,4],['quartz',8,22,4]]},16,24,{pack3:20,robot:16,drone:12}),
  outpost(2,'Twin Basins','Two basins meet at the hub.',{rocks:12,ridges:[[8,0,8,9],[8,16,8,25]],patches:[['iron',1,1,7],['quartz',1,24,7],['copper',3,6,3],['copper',15,1,7],['iron',15,24,7],['quartz',13,19,3]]},17,26,{robot:28,drone:28,pack3:12}),
  outpost(2,'Halcyon Heart','Crater, river and fault. Everything.',{rocks:10,ridges:ring(8.5,12.5,5.2,[Math.PI/2,-Math.PI/2]).concat([[0,18,5,19],[6,19,10,20],[11,18,15,19],[0,3,12,3],[14,3,15,3]]),patches:[['iron',0,0,6],['copper',15,0,6],['quartz',0,23,6],['iron',15,23,6],['copper',7,22,4],['quartz',7,1,4]]},16,24,{robot:44,drone:44,pack3:30}),
];
const REC_V=4; // records from before the three-world campaign still count as cleared (1 star); new runs are stamped v:4
// Par = a clean build: one final machine per goal at full speed, every input machine sized by ratio.
function parFor(L){
  const base=it=>ORE_ITEMS.includes(it)?60/MINER_TIME:SMELT_OF[it]?60/SMELT[SMELT_OF[it]].time:60/RECIPES[it].time;
  const rate={},depth=it=>ORE_ITEMS.includes(it)?0:SMELT_OF[it]?1:1+Math.max(...Object.keys(RECIPES[it].in).map(depth));
  const add=(it,r)=>{rate[it]=(rate[it]||0)+r;if(ORE_ITEMS.includes(it))return;if(SMELT_OF[it])return add(SMELT_OF[it],r);for(const [k,n] of Object.entries(RECIPES[it].in))add(k,r*n);};
  let tmax=0,dmax=0;
  // big orders get more final machines: aim to make each goal in about 2.5 minutes
  for(const [q,n] of Object.entries(L.quota)){const r=base(q)*Math.max(1,Math.ceil(n/(base(q)*2.5)));add(q,r);tmax=Math.max(tmax,n/r*60);dmax=Math.max(dmax,depth(q));}
  let cost=0,machines=0;
  for(const [it,r] of Object.entries(rate)){const m=Math.ceil(r/base(it)-1e-6),t=ORE_ITEMS.includes(it)?'miner':SMELT_OF[it]?'smelter':'assembler';cost+=m*costN(t);machines+=m;}
  cost+=machines*3; // belts
  // calibrated on real runs: on a phone each machine (with its belts and fixes) takes ~15 s to build,
  // and lean builds come in ~25% under the clean estimate
  L._m=machines;const time=Math.round((15+dmax*5+tmax+machines*15)/5)*5;
  return {time,cost:Math.round(cost*.75/5)*5};
}
for(const L of LEVELS){L.par=parFor(L);L.limit=Math.max(300,Math.ceil(L.par.time*3.5/60)*60);}
const WORLDS=WORLD_DEF.map((w,k)=>Object.assign({},w,{from:LEVELS.findIndex(L=>L.world===k),to:LEVELS.length-[...LEVELS].reverse().findIndex(L=>L.world===k)}));
const worldOf=i=>WORLDS.findIndex(w=>i>=w.from&&i<w.to);
function loadCamp(){try{const d=JSON.parse(localStorage.getItem('throughput-camp'))||{};for(const k in d)if(d[k]&&d[k].v!==REC_V)d[k]={restored:true};return d;}catch(e){return {};}}
function saveCamp(d){try{localStorage.setItem('throughput-camp',JSON.stringify(d));}catch(e){}cloudPush();}
function starsFor(i,rec){const L=LEVELS[i];rec=rec||loadCamp()[i];if(!rec)return 0;return 1+(rec.t!=null&&rec.t<=L.par.time?1:0)+(rec.c!=null&&rec.c<=L.par.cost?1:0);}
function unlocked(i){return i===0||!!loadCamp()[i-1];}
function starHTML(n){return '<span class="stars">'+[0,1,2].map(k=>k<n?'★':'<span class="off">★</span>').join('')+'</span>';}


// ---------- palette (from design tokens) ----------
const PAL={};
(function readPal(){const cs=getComputedStyle(document.documentElement);
  for(const k of ['world-void','world-ground','world-ground-2','world-grid','world-rock','world-rock-edge','ore-iron','ore-copper','ore-quartz','belt','belt-rail','belt-chev',
    'm-drill','m-drill-edge','m-smelt','m-smelt-edge','m-asm','m-asm-edge','m-split','m-split-edge','m-store','m-store-edge','m-tunnel','hub','fog',
    'accent','accent-2','good','bad','warn','filter','info','text-1','text-2','text-3','surface-1','surface-3','line-2'])PAL[k]=cs.getPropertyValue('--'+k).trim();})();
const FONT_DISPLAY='"Chakra Petch",sans-serif',FONT_UI='Inter,sans-serif';

// ---------- item categories + icons ----------
// shape = category, fill = item color, one dark interior detail (see design skill §6)
const CATS=[
  {id:'ore',name:'Ores',color:'var(--cat-ore)',shape:'round',items:['ironOre','copperOre','quartz']},
  {id:'smelt',name:'Smelted',color:'var(--cat-smelt)',shape:'square',items:['plate','wire','glass']},
  {id:'part',name:'Parts',color:'var(--cat-part)',shape:'hex',items:['gear','circuit','frame','lens','battery']},
  {id:'adv',name:'Advanced',color:'var(--cat-adv)',shape:'diamond',items:['motor','optic','drone','robot']},
  {id:'res',name:'Research',color:'var(--info)',shape:'round',items:['pack1','pack2','pack3']},
];
const CAT_OF={};for(const c of CATS)for(const i of c.items)CAT_OF[i]=c.id;
function drawItem(c,t,x,y,r){
  const it=ITEMS[t];if(!it)return;
  const cat=CAT_OF[t],ink='rgba(10,14,18,.78)';
  c.save();c.translate(x,y);c.lineJoin='round';c.lineCap='round';
  const path=pts=>{c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(a*r,b*r):c.moveTo(a*r,b*r));c.closePath();};
  const body=()=>{c.fillStyle=it.color;c.fill();c.lineWidth=Math.max(1,r*.14);c.strokeStyle='rgba(0,0,0,.55)';c.stroke();};
  const shine=()=>{c.save();c.clip();c.fillStyle='rgba(255,255,255,.28)';c.beginPath();c.ellipse(-r*.35,-r*.55,r*.75,r*.38,-.5,0,7);c.fill();c.restore();};
  if(cat==='res'){ // flask silhouette, tier shown by dots
    c.beginPath();c.moveTo(-.28*r,-.95*r);c.lineTo(.28*r,-.95*r);c.lineTo(.28*r,-.35*r);c.lineTo(.85*r,.6*r);c.quadraticCurveTo(.95*r,.95*r,.6*r,.95*r);c.lineTo(-.6*r,.95*r);c.quadraticCurveTo(-.95*r,.95*r,-.85*r,.6*r);c.lineTo(-.28*r,-.35*r);c.closePath();
    c.fillStyle=it.color;c.fill();c.lineWidth=Math.max(1,r*.14);c.strokeStyle='rgba(0,0,0,.55)';c.stroke();
    const tier=+t.slice(4);c.fillStyle=ink;for(let k=0;k<tier;k++){c.beginPath();c.arc((k-(tier-1)/2)*r*.36,r*.45,r*.12,0,7);c.fill();}
    c.fillStyle='rgba(255,255,255,.35)';c.fillRect(-.18*r,-.85*r,.12*r,.45*r);
  }else if(cat==='ore'){
    path([[-.82,-.18],[-.42,-.82],[.3,-.78],[.86,-.12],[.62,.72],[-.18,.86],[-.86,.42]]);body();
    c.save();path([[-.82,-.18],[-.42,-.82],[.3,-.78],[.86,-.12],[.62,.72],[-.18,.86],[-.86,.42]]);shine();
    if(t==='quartz'){c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=Math.max(1,r*.12);c.beginPath();c.moveTo(-r*.1,-r*.6);c.lineTo(r*.15,r*.1);c.lineTo(-r*.05,r*.6);c.stroke();}
    else{c.fillStyle=ink;c.beginPath();c.arc(r*.22,r*.18,r*.17,0,7);c.arc(-r*.3,r*.3,r*.11,0,7);c.fill();}
    c.restore();
  }else if(cat==='smelt'){
    path([[-.88,-.42],[.88,-.42],[.7,.55],[-.7,.55]]);
    c.save();body();c.restore();
    c.fillStyle='rgba(255,255,255,.35)';c.fillRect(-r*.66,-r*.32,r*1.32,r*.16);
    if(t==='wire'){c.strokeStyle=ink;c.lineWidth=Math.max(1,r*.13);for(const k of [-.35,0,.35]){c.beginPath();c.moveTo(k*r,-r*.12);c.lineTo(k*r,r*.42);c.stroke();}}
    else if(t==='glass'){c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=Math.max(1,r*.12);c.beginPath();c.moveTo(-r*.3,r*.38);c.lineTo(r*.05,-r*.1);c.stroke();}
    else{c.fillStyle=ink;c.beginPath();c.arc(-r*.45,r*.16,r*.09,0,7);c.arc(r*.45,r*.16,r*.09,0,7);c.fill();}
  }else if(cat==='part'){
    const hx=[];for(let k=0;k<6;k++){const a=Math.PI/6+k*Math.PI/3;hx.push([Math.cos(a)*.95,Math.sin(a)*.95]);}
    path(hx);body();c.save();path(hx);shine();c.restore();
    c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=Math.max(1,r*.13);
    if(t==='gear'){c.beginPath();for(let k=0;k<12;k++){const a=k*Math.PI/6,rr=k%2?r*.36:r*.5;c[k?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr);}c.closePath();c.fill();c.fillStyle=it.color;c.beginPath();c.arc(0,0,r*.15,0,7);c.fill();}
    else if(t==='circuit'){c.fillRect(-r*.3,-r*.3,r*.6,r*.6);for(const k of [-.18,.18]){c.beginPath();c.moveTo(-r*.5,k*r);c.lineTo(r*.5,k*r);c.moveTo(k*r,-r*.5);c.lineTo(k*r,r*.5);c.stroke();}}
    else if(t==='frame'){c.strokeRect(-r*.38,-r*.38,r*.76,r*.76);c.beginPath();c.moveTo(-r*.38,-r*.38);c.lineTo(r*.38,r*.38);c.moveTo(r*.38,-r*.38);c.lineTo(-r*.38,r*.38);c.stroke();}
    else if(t==='battery'){c.fillRect(-r*.22,-r*.42,r*.44,r*.8);c.fillRect(-r*.1,-r*.54,r*.2,r*.12);c.fillStyle=it.color;c.fillRect(-r*.04,-r*.26,r*.08,r*.3);c.fillRect(-r*.15,-r*.15,r*.3,r*.08);}
    else{c.beginPath();c.ellipse(0,0,r*.24,r*.46,0,0,7);c.stroke();}
  }else{
    path([[0,-1],[.95,0],[0,1],[-.95,0]]);body();c.save();path([[0,-1],[.95,0],[0,1],[-.95,0]]);shine();c.restore();
    c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=Math.max(1,r*.13);
    if(t==='motor'){c.beginPath();c.arc(0,0,r*.36,0,7);c.stroke();for(let k=0;k<3;k++){const a=k*2.094;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*r*.36,Math.sin(a)*r*.36);c.stroke();}}
    else if(t==='optic'){c.beginPath();c.moveTo(-r*.45,0);c.quadraticCurveTo(0,-r*.42,r*.45,0);c.quadraticCurveTo(0,r*.42,-r*.45,0);c.stroke();c.beginPath();c.arc(0,0,r*.13,0,7);c.fill();}
    else if(t==='drone'){c.beginPath();c.moveTo(-r*.34,-r*.34);c.lineTo(r*.34,r*.34);c.moveTo(r*.34,-r*.34);c.lineTo(-r*.34,r*.34);c.stroke();for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){c.beginPath();c.arc(a*r*.34,b*r*.34,r*.13,0,7);c.fill();}}
    else{c.fillRect(-r*.28,-r*.18,r*.16,r*.16);c.fillRect(r*.12,-r*.18,r*.16,r*.16);c.fillRect(-r*.22,r*.16,r*.44,r*.09);}
  }
  c.restore();
}
const ICON={};
for(const t in ITEMS){const oc=document.createElement('canvas');oc.width=oc.height=64;drawItem(oc.getContext('2d'),t,32,32,26);ICON[t]=oc.toDataURL();}
const TOOLICON={};
function toolIcon(id,extra){
  const key=id+(extra||'');if(TOOLICON[key])return TOOLICON[key];
  const oc=document.createElement('canvas');oc.width=oc.height=80;const c=oc.getContext('2d');c.translate(40,40);
  const fake={icon:true,x:0,y:0,dir:0,type:id,outQ:[],inQ:[],inv:{},recipe:extra||'gear',filters:[null,null,null,null],ore:'ironOre',timer:0,item:null,role:'in',partner:1,store:[]};
  c.scale(80/T*.92,80/T*.92);c.translate(-T/2,-T/2);
  drawBuilding(c,fake,0,true);
  return TOOLICON[key]=oc.toDataURL();
}

// ---------- rng / maps ----------
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hashStr(s){let h=2166136261;for(const ch of s){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h;}
let R=Math.random;
let VW=24,VH=15;const cam={x:0,y:0,z:1};
let HX=Math.floor(W/2)-1,HY=Math.floor(H/2)-1;
function inHub(x,y,m=0){return x>=HX-m&&x<=HX+2+m&&y>=HY-m&&y<=HY+2+m;}
function blankGrid(w,h){const g=[];for(let y=0;y<h;y++){g.push([]);for(let x=0;x<w;x++)g[y].push({t:'grass',b:null});}return g;}
function grow(g,w,h,type,x,y,size,avoid){
  if(x<0||y<0||x>=w||y>=h||avoid(x,y)||g[y][x].t!=='grass')return false;
  const cells=[[x,y]];g[y][x].t=type;let guard=0;
  while(cells.length<size&&guard++<300){
    const [px,py]=cells[Math.floor(R()*cells.length)];const k=Math.floor(R()*4);const nx=px+DX[k],ny=py+DY[k];
    if(nx<0||ny<0||nx>=w||ny>=h||avoid(nx,ny)||g[ny][nx].t!=='grass')continue;
    g[ny][nx].t=type;cells.push([nx,ny]);
  }
  return true;
}
function scatterRocks(g,w,h,count,avoid){
  let rocks=0,guard=0;
  while(rocks<count&&guard++<3000){
    let x=Math.floor(R()*w),y=Math.floor(R()*h);const n=1+Math.floor(R()*3);
    for(let i=0;i<n&&rocks<count;i++){
      if(x>=0&&y>=0&&x<w&&y<h&&!avoid(x,y)&&g[y][x].t==='grass'){g[y][x].t='rock';rocks++;}
      const k=Math.floor(R()*4);x+=DX[k];y+=DY[k];
    }
  }
}
function genShiftMap(){
  const g=blankGrid(W,H);const cx=HX+1,cy=HY+1;
  const avoid=(x,y)=>inHub(x,y,2);
  function cluster(type,minD,maxD,size){
    for(let tries=0;tries<400;tries++){
      const x=1+Math.floor(R()*(W-2)),y=1+Math.floor(R()*(H-2));
      const d=Math.hypot(x-cx,(y-cy)*(W>H?1.3:1));
      if(d<minD||d>maxD)continue;
      if(grow(g,W,H,type,x,y,size,avoid))return;
    }
  }
  if(W>H){
    cluster('iron',4,7,6);cluster('iron',6,11,5);cluster('copper',4,8,6);cluster('copper',6,11,5);
    cluster('quartz',7,12,5);cluster('quartz',8,14,5);cluster('iron',9,16,4);cluster('copper',9,16,4);
  }else{
    cluster('iron',3.5,6,6);cluster('iron',5,9,5);cluster('copper',3.5,6.5,6);cluster('copper',5,9,5);
    cluster('quartz',6,9.5,5);cluster('quartz',6.5,11,5);cluster('iron',7,12,4);cluster('copper',7,12,4);
  }
  scatterRocks(g,W,H,Math.round(34*W*H/360),avoid);
  return g;
}
function genLHMap(seed){
  R=rng(seed);const g=blankGrid(W,H);const avoid=(x,y)=>inHub(x,y,2);
  const clusterIn=(type,x0,y0,x1,y1,size)=>{for(let t=0;t<300;t++){const x=x0+Math.floor(R()*(x1-x0+1)),y=y0+Math.floor(R()*(y1-y0+1));if(grow(g,W,H,type,x,y,size,avoid))return;}};
  clusterIn('iron',13,13,17,17,6);clusterIn('copper',23,13,28,17,6);clusterIn('iron',23,23,28,28,5);clusterIn('copper',13,23,17,28,5);
  clusterIn('quartz',31,13,36,28,6);clusterIn('quartz',5,13,10,28,6);
  for(let i=0;i<24;i++){const t=['iron','copper','quartz'][i%3];clusterIn(t,1,1,W-2,H-2,5+Math.floor(R()*5));}
  scatterRocks(g,W,H,150,avoid);
  return g;
}
function genLevelMap(L,landscape){
  R=rng(hashStr(L.name));
  const w=L.w,h=L.h,[hx,hy]=L.hub;
  let g=blankGrid(w,h);
  const near=(x,y,m)=>x>=hx-m&&x<=hx+2+m&&y>=hy-m&&y<=hy+2+m;
  for(const [x0,y0,x1,y1] of L.ridges)for(let y=Math.min(y0,y1);y<=Math.max(y0,y1);y++)for(let x=Math.min(x0,x1);x<=Math.max(x0,x1);x++)g[y][x].t='rock';
  for(const [t,x,y,s] of L.patches)grow(g,w,h,t,x,y,s,(a,b)=>near(a,b,1));
  scatterRocks(g,w,h,L.rocks,(a,b)=>near(a,b,1));
  if(landscape){
    const t=blankGrid(h,w);for(let y=0;y<h;y++)for(let x=0;x<w;x++)t[x][y].t=g[y][x].t;
    g=t;W=h;H=w;HX=hy;HY=hx;
  }else{W=w;H=h;HX=hx;HY=hy;}
  return g;
}

// ---------- state ----------
let S, terrainCanvas;
let tool='belt', gdir=0, recipe='gear', splitTpl=[null,null,null,null], hover=null;
const SIDE_NAMES=['Right','Down','Left','Up'];
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
const DPR=Math.min(2,window.devicePixelRatio||1);
const isPortrait=()=>window.innerHeight>window.innerWidth*1.1;
function baseState(){
  return {bs:[],stock:window.__richStock?{ironOre:999,plate:999,wire:999,gear:99,circuit:99}:{},strikes:0,maxStrikes:3,completed:0,earned:0,time:0,orders:[],nextOrder:40,oid:0,
     upg:{belt:0,miner:0,machine:0},pr:0,introduced:new Set(),paused:true,speed:1,over:false,floats:[],shake:0,
     tools:ALL_TOOLS,recipes:ALL_RECIPES,fx:[],hubPulse:0,bad:null};
}
function finishSetup(){
  if(S.mode!=='lh'){cam.x=0;cam.y=0;cam.z=1;}
  const hub={type:'hub',x:HX,y:HY,dir:0};S.hub=hub;
  for(let y=HY;y<HY+3;y++)for(let x=HX;x<HX+3;x++)S.grid[y][x].b=hub;
  hist=[];curOps=null;
  if(!S.recipes.includes(recipe))recipe=S.recipes[0]||'gear';
  if(!S.tools.includes(tool))tool='belt';
  buildTerrain();buildTools();layout();
  if(S.big){cam.z=1;cam.x=HX+1.5-VW/2;cam.y=HY+1.5-VH/2;clampCam();} // big outposts open centred on the hub
  sel=null;trayKey='';setTool(S.tools.includes(tool)||tool==='delete'?tool:'inspect');updateUI();
}
function newShift(o){
  if(o){W=o.W;H=o.H;}else if(isPortrait()){W=12;H=18;}else{W=24;H=15;}
  HX=Math.floor(W/2)-1;HY=Math.floor(H/2)-1;
  const seed=o?o.seed:(Math.random()*1e9)|0;R=rng(seed);
  S=baseState();S.mode='shift';S.seed=seed;S.grid=genShiftMap();S.tools=ALL_TOOLS.slice(0,7).concat(['lab'],ALL_TOOLS.slice(7));S.recipes=ALL_RECIPES.concat(PACKS);
  addOrder('plate',10,120);S.introduced.add('plate');
  finishSetup();
}
function newLongHaul(data){
  W=LH.W;H=LH.H;HX=19;HY=19;
  S=baseState();S.mode='lh';
  S.seed=data?data.seed:(Math.random()*1e9)|0;
  S.grid=genLHMap(S.seed);
  S.owned=new Set(data?data.owned:[]);
  if(!data)for(let a=2;a<=4;a++)for(let b=2;b<=4;b++)S.owned.add(a+','+b);
  S.bought=data?data.bought:0;S.res=new Set(data?data.res:[]);S.resActive=data&&data.resActive||null;
  S.upg=data?data.upg:{belt:0,miner:0,machine:0};
  S.shipped=data?data.shipped:{};S.ms=data?data.ms:0;
  S.contracts=data?data.contracts:[];S.nextContract=data?data.nextContract:40;
  S.stock=data&&data.stock?data.stock:data?{plate:40+Math.round((data.money||0)/4),wire:20,ironOre:30}:baseState().stock;
  S.time=data?data.time:0;
  if(S.resActive&&!Object.keys(S.resActive.got||{}).every(k=>PACKS.includes(k)))S.resActive.got={};
  S.msg=data?data.msg:'Head office has handed you Kessa Station. Ship 50 iron plates to get the lights back on.';
  S.tools=lhTools();S.recipes=lhRecipes();
  if(data){cam.x=data.cam.x;cam.y=data.cam.y;cam.z=data.cam.z;}else cam.z=1;
  finishSetup();
  if(!data){cam.x=HX+1.5-VW/2/cam.z;cam.y=HY+1.5-VH/2/cam.z;}
  if(data){
    for(const [type,x,y,dir,extra] of data.bs){const c=cell(x,y);if(!c||c.b||!(type in COST||type==='sorter')||c.t==='rock'||(type==='miner'&&!ORE[c.t]))continue;
      const ty=type==='sorter'?'splitter':type;
      const b=makeBuilding(ty,x,y,dir);if(ty==='assembler'&&RECIPES[extra])b.recipe=extra;if(ty==='splitter'){b.filters=[null,null,null,null];if(Array.isArray(extra))extra.forEach((f,k)=>{if(ITEMS[f])b.filters[k]=f;});else if(ITEMS[extra])b.filters[dir]=extra;}c.b=b;S.bs.push(b);}
    relink();
  }
  clampCam();
}
function lhSave(){
  if(!S||S.mode!=='lh')return;
  const d={v:3,seed:S.seed,stock:S.stock,owned:[...S.owned],bought:S.bought,res:[...S.res],upg:S.upg,shipped:S.shipped,ms:S.ms,
    contracts:S.contracts,nextContract:S.nextContract,resActive:S.resActive,time:S.time,saved:Date.now(),cam:{x:cam.x,y:cam.y,z:cam.z},msg:S.msg,
    bs:S.bs.map(b=>[b.type,b.x,b.y,b.dir,b.recipe||(b.filters&&b.filters.some(Boolean)?b.filters:0)])};
  try{localStorage.setItem('throughput-lh',JSON.stringify(d));}catch(e){}
  cloudPush();
}
function lhLoad(){try{const d=JSON.parse(localStorage.getItem('throughput-lh'));return d&&d.v>=3?d:null;}catch(e){return null;}}
function lhClear(){try{localStorage.removeItem('throughput-lh');}catch(e){}cloudPush();}
function newLevel(i,land){
  const L=LEVELS[i];if(land==null)land=!isPortrait();
  S=baseState();S.mode='camp';S.level=i;S.land=land;S.big=!!L.big;S.theme=L.theme||null;
  S.grid=genLevelMap(L,land);
  S.stock=Object.assign(window.__richStock?baseState().stock:{},L.stock);S.tools=L.tools.concat(['delete','inspect']);S.recipes=L.recipes;S.limit=L.limit;
  S.orders=Object.entries(L.quota).map(([item,qty],k)=>({id:k,item,qty,got:0}));
  finishSetup();
}
const beltSpeed=()=>2*(1+.25*S.upg.belt);
const minerMult=()=>1+.25*S.upg.miner;
const machMult=()=>1+.25*S.upg.machine;
const level=()=>S.completed+Math.floor(S.time/150);
const cell=(x,y)=>(x>=0&&y>=0&&x<W&&y<H)?S.grid[y][x]:null;
const buildCost=()=>S.bs.reduce((a,b)=>a+costN(b.type),0);

function makeBuilding(type,x,y,dir){
  const b={type,x,y,dir,util:0,born:NOW()};
  if(type==='belt')b.items=[];
  if(type==='splitter'||type==='sorter'||type==='tunnel'){b.item=null;b.rr=0;}
  if(type==='splitter')b.filters=Array.isArray(splitTpl)?splitTpl.slice():[null,null,null,null];
  if(type==='tunnel'){b.role='in';b.partner=null;b.dist=1;}
  if(type==='storage')b.store=[];
  if(type==='lab'){b.packs={};b.timer=0;}
  if(type==='miner'){b.timer=0;b.outQ=[];b.ore=ORE[S.grid[y][x].t];}
  if(type==='smelter'){b.inQ=[];b.cur=null;b.timer=0;b.outQ=[];}
  if(type==='assembler'){b.recipe=recipe;b.inv={};b.working=false;b.timer=0;b.outQ=[];}
  return b;
}
const LIGHT=t=>t==='belt'||t==='splitter'||t==='sorter'||t==='tunnel';
function canPlace(x,y,type){
  if(!(type in COST)||type==='delete'||type==='inspect'||type==='pan'||!S.tools.includes(type))return false;
  const c=cell(x,y);if(!c||c.t==='rock'||!owns(x,y))return false;
  if(type==='miner'&&!ORE[c.t])return false;
  const e=c.b;
  if(e){if(e.type==='hub')return false;if(e.type===type)return true;if(!LIGHT(e.type))return false;}
  const need=Object.assign({},BCOST[type]);if(e)for(const k in BCOST[e.type])need[k]=(need[k]||0)-BCOST[e.type][k];
  return Object.entries(need).every(([k,n])=>n<=0||(S.stock[k]||0)>=n);
}

// ---------- undo history: one entry per gesture ----------
let hist=[],curOps=null;
const snap=b=>b&&b.type!=='hub'?{type:b.type,dir:b.dir,recipe:b.recipe,filters:b.filters&&b.filters.slice()}:null;
function record(x,y){if(!curOps||curOps.some(o=>o.x===x&&o.y===y))return;curOps.push({x,y,before:snap(cell(x,y).b)});}
function beginOp(){curOps=[];}
function endOp(){if(curOps&&curOps.length){hist.push(curOps);if(hist.length>60)hist.shift();setTimeout(saveRun,0);}curOps=null;updateUndo();}
function undo(){
  if(S.over)return;
  const ops=hist.pop();if(!ops){updateUndo();return;}
  const need={};
  for(const o of ops){const cur=cell(o.x,o.y).b;if(cur&&cur.type==='hub')continue;
    const same=cur&&o.before&&cur.type===o.before.type;
    if(!same){if(cur)for(const k in BCOST[cur.type])need[k]=(need[k]||0)-BCOST[cur.type][k];if(o.before)for(const k in BCOST[o.before.type])need[k]=(need[k]||0)+BCOST[o.before.type][k];}}
  const short=Object.entries(need).find(([k,n])=>n>0&&(S.stock[k]||0)<n);
  if(short){hist.push(ops);notify(ICON[short[0]],`Need ${short[1]} ${ITEMS[short[0]].name} to undo`,'bad');UI.sound('bad');updateUndo();return;}
  for(const o of ops.slice().reverse()){
    const c=cell(o.x,o.y),cur=c.b,bf=o.before;if(cur&&cur.type==='hub')continue;
    if(cur&&bf&&cur.type===bf.type){cur.dir=bf.dir;
      if(bf.type==='assembler'&&cur.recipe!==bf.recipe){cur.recipe=bf.recipe;cur.inv={};cur.working=false;cur.timer=0;}
      if(bf.type==='splitter')cur.filters=bf.filters.slice();continue;}
    if(cur)remove(o.x,o.y);
    if(bf){const b=makeBuilding(bf.type,o.x,o.y,bf.dir);if(bf.type==='assembler')b.recipe=bf.recipe;if(bf.type==='splitter')b.filters=bf.filters.slice();c.b=b;S.bs.push(b);payC(BCOST[bf.type]);}
  }
  relink();updateUndo();updateUI();
}

function setRecipeOn(b){b.recipe=recipe;b.inv={};b.working=false;b.timer=0;b.born=NOW();}
function place(x,y,type,dir){
  if(!canPlace(x,y,type))return false;
  record(x,y);
  const c=cell(x,y),e=c.b;
  if(e&&e.type===type){
    if(type==='assembler'){if(e.recipe!==recipe)setRecipeOn(e);}
    else e.dir=dir;
    relink();return true;
  }
  if(e)remove(x,y);
  const b=makeBuilding(type,x,y,dir);c.b=b;S.bs.push(b);payC(BCOST[type]);
  relink();
  return true;
}
function remove(x,y){
  const c=cell(x,y);if(!c||!c.b||c.b.type==='hub')return false;
  record(x,y);const b=c.b;c.b=null;S.bs.splice(S.bs.indexOf(b),1);gainC(BCOST[b.type]);relink();S.fx.push({b:Object.assign({},b,{item:null,items:[],store:[]}),t:NOW()});if(sel===b)sel=null;return true;
}
// pair tunnels: each entrance links to the next tunnel ahead (same direction, within range)
function relink(){
  const ts=S.bs.filter(b=>b.type==='tunnel');
  for(const t of ts){t.role=null;t.partner=null;}
  ts.sort((a,b)=>(DX[a.dir]*a.x+DY[a.dir]*a.y)-(DX[b.dir]*b.x+DY[b.dir]*b.y));
  for(const t of ts){
    if(t.role)continue;t.role='in';
    for(let k=1;k<=TUNNEL_RANGE;k++){
      const c=cell(t.x+DX[t.dir]*k,t.y+DY[t.dir]*k);if(!c)break;
      const o=c.b;if(o&&o.type==='tunnel'&&o.dir===t.dir){if(!o.role){o.role='out';o.partner=t;t.partner=o;t.dist=k;}break;}
    }
  }
}

// ---------- simulation ----------
function accept(b,t,md){
  if(!b)return false;
  switch(b.type){
    case 'belt': {if(md===(b.dir+2)%4)return false;const l=b.items[b.items.length-1];if(l&&l.p<BGAP-STEP_TOL-1e-9)return false;b.items.push({t,p:l?Math.min(CARRY,Math.max(0,l.p-BGAP)):CARRY,ed:md});return true;}
    case 'splitter': if(b.item)return false; b.item={t,p:0,ed:md}; return true;
    case 'sorter': if(b.item||md!==b.dir)return false; b.item={t,p:0,ed:md}; return true;
    case 'tunnel': if(b.role!=='in'||b.item||md===(b.dir+2)%4)return false; b.item={t,p:0,ed:md}; return true;
    case 'smelter': if(md===(b.dir+2)%4||!SMELT[t]||b.inQ.length>=4)return false; if(t==='quartz'&&S.mode==='lh'&&!S.res.has('quartz'))return false; b.inQ.push(t); return true;
    case 'assembler': {if(md===(b.dir+2)%4)return false;const need=RECIPES[b.recipe].in[t];if(!need||(b.inv[t]||0)>=need*2)return false;b.inv[t]=(b.inv[t]||0)+1;return true;}
    case 'hub': case 'depot': deliver(t); return true;
    case 'storage': if(md===(b.dir+2)%4||b.store.length>=STORE_CAP)return false; b.store.push(t); return true;
    case 'lab': {if(!PACKS.includes(t))return false;if((b.packs[t]||0)>=LAB_CAP/2)return false;b.packs[t]=(b.packs[t]||0)+1;return true;}
  }
  return false;
}
// would this building take an item arriving while moving in direction md? (layout only, ignores what it holds)
function acceptsFrom(nb,md){
  if(!nb)return false;
  switch(nb.type){
    case 'belt':return md!==(nb.dir+2)%4;
    case 'splitter':case 'hub':case 'depot':return true;
    case 'sorter':return md===nb.dir;
    case 'tunnel':return nb.role==='in'&&md!==(nb.dir+2)%4;
    case 'miner':return false;
  }
  return md!==(nb.dir+2)%4;
}
function push(b,t,d){const c=cell(b.x+DX[d],b.y+DY[d]);return c?accept(c.b,t,d):false;}
function step(dt){
  S.time+=dt;
  const bsp=beltSpeed(),mm=minerMult(),am=machMult(),uk=Math.min(1,dt/8);STEP_TOL=bsp*dt;
  let up=0;
  for(const b of S.bs){
    let busy=0;up+=UPKEEP[b.type]||0;
    switch(b.type){
      case 'belt':{
        const its=b.items;
        for(let i=0;i<its.length;i++){const lim=i===0?9:its[i-1].p-BGAP;its[i].p=Math.max(its[i].p,Math.min(its[i].p+bsp*dt,lim));}
        if(its.length&&its[0].p>=1){CARRY=Math.min(BGAP,its[0].p-1);const ok=push(b,its[0].t,b.dir);CARRY=0;
          if(ok)its.shift();else its[0].p=1;}
        break;}
      case 'splitter':
        if(b.item){b.item.p+=bsp*2*dt;if(b.item.p>=1){b.item.p=1;const back=(b.item.ed+2)%4;
          // sides filtered to this item take it; otherwise it's shared among the unfiltered (Any) sides
          const fl=b.filters,t=b.item.t,match=fl.some((f,d)=>f===t&&d!==back);
          for(let k=0;k<4;k++){const d=(b.rr+k)%4;if(d===back||(match?fl[d]!==t:!!fl[d]))continue;if(push(b,t,d)){b.rr=(d+1)%4;b.item=null;break;}}}}
        break;
      case 'sorter':
        if(b.item){b.item.p+=bsp*2*dt;if(b.item.p>=1){b.item.p=1;
          if(b.item.t===b.filter){if(push(b,b.item.t,b.dir))b.item=null;}
          else for(let k=0;k<2;k++){const off=[1,3][(b.rr+k)%2];if(push(b,b.item.t,(b.dir+off)%4)){b.rr=(b.rr+k+1)%2;b.item=null;break;}}}}
        break;
      case 'tunnel':
        if(b.item){
          if(b.role==='in'){b.item.p+=bsp*2*dt;
            if(b.item.p>=1){b.item.p=1;const o=b.partner;if(o&&!o.item){o.item={t:b.item.t,p:.5,ed:b.dir};b.item=null;}}}
          else{b.item.p+=bsp*2*dt;if(b.item.p>=1){b.item.p=1;if(push(b,b.item.t,b.dir))b.item=null;}}
        }
        break;
      case 'lab':{
        const a=S.resActive,need=a?resCost(a.id):null;
        const k=need&&PACKS.find(p=>(b.packs[p]||0)>0&&(a.got[p]||0)<(need[p]||0));
        if(k){busy=1;b.timer+=dt*am;if(b.timer>=LAB_TIME){b.timer=0;b.packs[k]--;a.got[k]=(a.got[k]||0)+1;msfx(b,'lab');if(!resLeft(a))completeResearch();}}else b.timer=0;
        b.util+=(busy-b.util)*uk;break;}
      case 'storage':
        if(b.store.length){ // send the oldest item that the next tile will take, so one stuck type can't block the rest
          const tried=new Set();
          for(let i=0;i<b.store.length&&tried.size<6;i++){const t=b.store[i];if(tried.has(t))continue;tried.add(t);
            if(push(b,t,b.dir)){b.store.splice(i,1);break;}}
        }
        break;
      case 'miner':
        if(b.outQ.length<1){busy=1;b.timer+=dt*mm;if(b.timer>=MINER_TIME){b.timer=0;b.outQ.push(b.ore);msfx(b,'drill');}}
        break;
      case 'smelter':
        if(!b.cur&&b.inQ.length&&b.outQ.length<2){b.cur=b.inQ.shift();b.timer=0;}
        if(b.cur){busy=1;b.timer+=dt*am;if(b.timer>=SMELT[b.cur].time){b.outQ.push(SMELT[b.cur].out);b.cur=null;msfx(b,'smelt');}}
        break;
      case 'assembler':{
        const r=RECIPES[b.recipe];
        if(!b.working&&b.outQ.length<2&&Object.entries(r.in).every(([k,n])=>(b.inv[k]||0)>=n)){
          for(const k in r.in)b.inv[k]-=r.in[k];b.working=true;b.timer=0;}
        if(b.working){busy=1;b.timer+=dt*am;if(b.timer>=r.time){b.outQ.push(b.recipe);b.working=false;msfx(b,PACKS.includes(b.recipe)?'pack':CAT_OF[b.recipe]==='adv'?'stamp':'craft');}}
        break;}
    }
    if(b.outQ){b.util+=(busy-b.util)*uk;if(b.outQ.length&&push(b,b.outQ[0],b.dir))b.outQ.shift();}
  }
  if(S.mode==='shift'){
    for(let i=S.orders.length-1;i>=0;i--){
      const o=S.orders[i];o.left-=dt;
      if(o.left<=0){S.orders.splice(i,1);S.strikes++;S.shake=.5;
        notify(ICON[o.item],'Order missed','bad');UI.sound('fail');
        if(S.strikes>=S.maxStrikes){gameOver();return;}}
    }
    if(S.orders.length<MAX_ORDERS){
      if(S.orders.length===0&&S.nextOrder>5)S.nextOrder=5;
      S.nextOrder-=dt;
      if(S.nextOrder<=0){genOrder();S.nextOrder=Math.max(14,38-level()*1.1);}
    }
  } // outposts have no time limit: time only decides the time-par star
  if(S.mode==='lh')lhStep(dt,up);
  for(const f of S.floats)f.life-=dt;S.floats=S.floats.filter(f=>f.life>0);
  if(S.shake>0)S.shake-=dt;
}
function lhStep(dt,up){
  for(let i=S.contracts.length-1;i>=0;i--){const o=S.contracts[i];o.left-=dt;
    if(o.left<=0){S.contracts.splice(i,1);notify(ICON[o.item],'Contract expired');}}
  if(S.contracts.length<2){S.nextContract-=dt;if(S.nextContract<=0){genContract();S.nextContract=45;}}
}
function genContract(){
  const pool=Object.keys(OBASE).filter(lhCanMake);if(!pool.length)return;
  let tot=0;const ws=pool.map((k,i)=>{let w=1+i*.6;if(S.contracts.some(o=>o.item===k))w*=.2;tot+=w;return w;});
  let rr=Math.random()*tot,item=pool[pool.length-1];for(let k=0;k<pool.length;k++){rr-=ws[k];if(rr<=0){item=pool[k];break;}}
  const [bq,ut]=OBASE[item];
  const qty=Math.max(3,Math.round(bq*2*(1+S.ms*.3)*(.8+Math.random()*.4)));
  const time=Math.round(120+qty*ut*1.2);
  const b=Math.round(ITEMS[item].value*qty*.25)+6;
  S.contracts.push({item,qty,got:0,left:time,total:time,bonus:{plate:b,wire:Math.round(b*.6),pack1:Math.max(2,Math.round(qty/3))}});
}
function bundleHTML(c,cls){return Object.entries(c).filter(([k,n])=>n>0).map(([k,n])=>`<span class="bundle${cls?' '+cls:''}">${itemImg(k)}${fmtMoney(n)}</span>`).join('');}
function bundleText(c){return Object.entries(c).filter(([k,n])=>n>0).map(([k,n])=>`+${n} ${ITEMS[k].name}`).join(', ');}
function resCost(id){if(id.startsWith('up:'))return upgCostAt(S.upg[id.slice(3)]);const x=RESEARCH.find(y=>y.id===id);return x?x.cost:{};}
function resLeft(a){return Object.entries(resCost(a.id)).reduce((s,[k,n])=>s+Math.max(0,n-(a.got[k]||0)),0);}
function resProgress(a){const tot=Object.values(resCost(a.id)).reduce((s,n)=>s+n,0);return tot?1-resLeft(a)/tot:1;}
const resNeedLeft=resLeft;
function lhDeliver(t){
  S.shipped[t]=(S.shipped[t]||0)+1;
  let c=null;for(const o of S.contracts)if(o.item===t&&o.got<o.qty&&(!c||o.left<c.left))c=o;
  if(c){c.got++;if(c.got>=c.qty){gainC(c.bonus);S.contracts.splice(S.contracts.indexOf(c),1);
    notify(ICON[t],'Contract done','good');UI.sound('coin');float(HX+1,HY,'+bonus',PAL.good,1.6);S.nextContract=Math.min(S.nextContract,20);}}
  const m=MILESTONES[S.ms];
  if(m&&(S.shipped[m.item]||0)>=m.n){S.ms++;gainC(m.bonus);S.msg=m.msg;
    notify('trophy','Milestone reached','accent');UI.sound('win');}
}
function deliver(t){
  S.hubPulse=NOW();UI.sound('deliver');S.stock[t]=(S.stock[t]||0)+1;
  if(S.mode==='lh'){lhDeliver(t);return;}
  if(S.mode==='camp'){
    const q=S.orders.find(o=>o.item===t&&o.got<o.qty);
    if(q){q.got++;if(S.orders.every(o=>o.got>=o.qty))levelWin();}
    return;
  }
  let best=null;
  for(const o of S.orders)if(o.item===t&&o.got<o.qty&&(!best||o.left<best.left))best=o;
  if(best){
    best.got++;
    if(best.got>=best.qty){
      S.orders.splice(S.orders.indexOf(best),1);S.completed++;gainC(best.reward);
      notify(ICON[t],'Order done','good');UI.sound('coin');float(HX+1,HY,'+bonus',PAL.good,1.6);
      if(S.orders.length<MAX_ORDERS)S.nextOrder=Math.min(S.nextOrder,6);
    }
  }
  S.earned++;
}
function addOrder(item,qty,time){
  const lv=level(),b=Math.max(4,Math.round(ITEMS[item].value*qty*.2+lv));const reward={plate:b,wire:Math.round(b*.7)};
  S.orders.push({id:++S.oid,item,qty,got:0,left:time,total:time,reward});
}
function genOrder(){
  const lv=level();const pool=[];
  for(const [m,items] of TIERS)if(lv>=m)for(const i of items)pool.push({i,m});
  let pick=pool.find(p=>!S.introduced.has(p.i));
  if(!pick){
    let tot=0;const ws=pool.map(p=>{let w=1+p.m/3;if(S.orders.some(o=>o.item===p.i))w*=.25;tot+=w;return w;});
    let r=Math.random()*tot;for(let k=0;k<pool.length;k++){r-=ws[k];if(r<=0){pick=pool[k];break;}}
    pick=pick||pool[pool.length-1];
  }
  const item=pick.i;S.introduced.add(item);
  const [bq,ut]=OBASE[item];
  const qty=Math.max(2,Math.round(bq*(1+lv*.12)*(.85+Math.random()*.3)));
  const time=Math.round(30+qty*ut*Math.max(.5,1-lv*.025));
  addOrder(item,qty,time);
}
function float(x,y,text,color,life=1.4){const px=(x+.5)*T,k=S.floats.filter(f=>Math.abs(f.x-px)<T&&f.life>f.max*.4).length;S.floats.push({x:px,y:(y+.5)*T-k*24,text,color,life,max:life});}


// ---------- rendering ----------
const NOW=()=>performance.now();
function buildTerrain(){
  terrainCanvas=document.createElement('canvas');terrainCanvas.width=W*T;terrainCanvas.height=H*T;
  const c=terrainCanvas.getContext('2d');
  const th=S.theme||{},G1=th.g1||PAL['world-ground'],G2=th.g2||PAL['world-ground-2'],GR=th.grid||PAL['world-grid'],RK=th.rock||PAL['world-rock'],RE=th.edge||PAL['world-rock-edge'];
  c.fillStyle=G1;c.fillRect(0,0,W*T,H*T);
  const pr=rng(77);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const t=S.grid[y][x].t,px=x*T,py=y*T;
    c.fillStyle=(x+y)%2?G1:G2;c.fillRect(px,py,T,T);
    c.strokeStyle=GR;c.lineWidth=1;c.strokeRect(px+.5,py+.5,T-1,T-1);
    if(t==='rock'){
      c.fillStyle=RK;c.beginPath();
      c.moveTo(px+6,py+T-6);c.lineTo(px+4,py+15);c.lineTo(px+13,py+5);c.lineTo(px+T-9,py+6);c.lineTo(px+T-4,py+19);c.lineTo(px+T-7,py+T-5);c.closePath();c.fill();
      c.strokeStyle=RE;c.lineWidth=2;c.stroke();
      c.fillStyle='rgba(255,255,255,.06)';c.beginPath();c.moveTo(px+14,py+8);c.lineTo(px+T-10,py+9);c.lineTo(px+T-13,py+14);c.lineTo(px+12,py+13);c.fill();
    }else if(ORE[t]){
      c.fillStyle=PAL['ore-'+t];c.fillRect(px+1,py+1,T-2,T-2);
      for(let i=0;i<5;i++)drawItem(c,ORE[t],px+8+pr()*(T-16),py+8+pr()*(T-16),3+pr()*2.5);
    }
  }
}
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function plate(c,px,py,fill,edge){ // building base: rounded plate, light from top-left
  rr(c,px+3,py+3,T-6,T-6,7);c.fillStyle=fill;c.fill();
  c.save();c.clip();c.fillStyle='rgba(255,255,255,.07)';c.fillRect(px,py,T,10);c.fillStyle='rgba(0,0,0,.18)';c.fillRect(px,py+T-10,T,10);c.restore();
  rr(c,px+3,py+3,T-6,T-6,7);c.strokeStyle=edge;c.lineWidth=2;c.stroke();c.lineWidth=1;
}
function nub(c,b,col){
  c.save();c.translate(b.x*T+T/2,b.y*T+T/2);c.rotate(b.dir*Math.PI/2);
  c.fillStyle=col;c.beginPath();c.moveTo(T/2-1,0);c.lineTo(T/2-8,-6);c.lineTo(T/2-8,6);c.closePath();c.fill();c.restore();
}
function dot(c,x,y,col){c.fillStyle='rgba(0,0,0,.5)';c.beginPath();c.arc(x,y,5.5,0,7);c.fill();c.fillStyle=col;c.beginPath();c.arc(x,y,4,0,7);c.fill();}
function drawSplitter(c,b){
  const px=b.x*T,py=b.y*T,cx=px+T/2,cy=py+T/2;
  plate(c,px,py,PAL['m-split'],PAL['m-split-edge']);
  for(let d=0;d<4;d++){
    let out=!!b.icon,inn=false;
    if(!b.icon&&S){const nb=cell(b.x+DX[d],b.y+DY[d])?.b;out=acceptsFrom(nb,d);inn=!!nb&&!out&&nb.dir===(d+2)%4;}
    c.save();c.translate(cx,cy);c.rotate(d*Math.PI/2);
    const f=b.filters&&b.filters[d];
    if(f){const on=out||!!b.icon;c.globalAlpha*=on?1:.45;
      c.fillStyle=PAL.filter;c.beginPath();c.moveTo(T/2-1,0);c.lineTo(T/2-5,-4.5);c.lineTo(T/2-5,4.5);c.closePath();c.fill();
      c.fillStyle='#0e1a19';c.beginPath();c.arc(10.5,0,6.4,0,7);c.fill();c.strokeStyle=PAL.filter;c.lineWidth=1.4;c.stroke();
      c.translate(10.5,0);c.rotate(-d*Math.PI/2);drawItem(c,f,0,0,4.6);c.globalAlpha/=on?1:.45;}
    else if(out){c.strokeStyle=PAL.accent;c.lineWidth=3;c.beginPath();c.moveTo(6,0);c.lineTo(T/2-9,0);c.stroke();
      c.fillStyle=PAL.accent;c.beginPath();c.moveTo(T/2-2,0);c.lineTo(T/2-10,-6);c.lineTo(T/2-10,6);c.closePath();c.fill();}
    else if(inn){c.strokeStyle='rgba(245,184,65,.35)';c.lineWidth=3;c.beginPath();c.moveTo(T/2-3,0);c.lineTo(8,0);c.stroke();}
    else{c.fillStyle='rgba(138,114,48,.5)';c.fillRect(T/2-7,-1.5,4,3);}
    c.restore();
  }
  if(!(b.filters&&b.filters.some(Boolean))){c.fillStyle=PAL.accent;c.beginPath();c.arc(cx,cy,4,0,7);c.fill();}
  c.lineWidth=1;
}
const OUTS=['miner','smelter','assembler','storage'];
function feeds(nb,d){return !!nb&&((nb.type==='belt'&&nb.dir===d)||(OUTS.includes(nb.type)&&nb.dir===d)||(nb.type==='tunnel'&&nb.role==='out'&&nb.dir===d));}
// -1 = straight; otherwise the direction items move as they enter from the side
function beltCurve(b){
  const back=(b.dir+2)%4;if(feeds(cell(b.x+DX[back],b.y+DY[back])?.b,b.dir))return -1;
  let side=-1,n=0;for(const s2 of [(b.dir+1)%4,(b.dir+3)%4]){if(feeds(cell(b.x+DX[s2],b.y+DY[s2])?.b,(s2+2)%4)){side=(s2+2)%4;n++;}}
  return n===1?side:-1;
}
// point at u (0..1) along a curved belt, in world pixels
function curvePt(b,md,u){
  const flip=((md-b.dir+4)%4)===3?-1:1,a=Math.PI-u*Math.PI/2,R=T/2;
  const lx=T/2+R*Math.cos(a),ly=(-T/2+R*Math.sin(a))*flip;
  const ang=b.dir*Math.PI/2,cs=Math.cos(ang),sn=Math.sin(ang);
  return [b.x*T+T/2+lx*cs-ly*sn,b.y*T+T/2+lx*sn+ly*cs];
}
function drawBelt(c,b,time){
  const md=b.cv!=null?b.cv:-1;
  if(md>=0){
    const flip=((md-b.dir+4)%4)===3?-1:1;
    c.save();c.translate(b.x*T+T/2,b.y*T+T/2);c.rotate(b.dir*Math.PI/2);c.scale(1,flip);
    const ox=T/2,oy=-T/2,ri=5,ro=T-5;
    c.fillStyle=PAL.belt;c.beginPath();c.arc(ox,oy,ro,Math.PI/2,Math.PI);c.arc(ox,oy,ri,Math.PI,Math.PI/2,true);c.closePath();c.fill();
    c.strokeStyle=PAL['belt-rail'];c.lineWidth=3;c.beginPath();c.arc(ox,oy,ro-1.5,Math.PI/2,Math.PI);c.stroke();c.beginPath();c.arc(ox,oy,ri+1.5,Math.PI/2,Math.PI);c.stroke();
    c.save();c.beginPath();c.arc(ox,oy,ro-3,Math.PI/2,Math.PI);c.arc(ox,oy,ri+3,Math.PI,Math.PI/2,true);c.closePath();c.clip();
    const sp=(time*(S?beltSpeed():2))%0.5;c.strokeStyle=PAL['belt-chev'];c.lineWidth=3;
    for(let k=-1;k<3;k++){const u=sp+k*.5;if(u<-.2||u>1.2)continue;const a=Math.PI-u*Math.PI/2,R=T/2;
      const px=ox+R*Math.cos(a),py=oy+R*Math.sin(a),tx=Math.sin(a),ty=-Math.cos(a),nx=Math.cos(a),ny=Math.sin(a);
      c.beginPath();c.moveTo(px-tx*5+nx*8,py-ty*5+ny*8);c.lineTo(px+tx*3,py+ty*3);c.lineTo(px-tx*5-nx*8,py-ty*5-ny*8);c.stroke();}
    c.restore();c.restore();return;
  }
  c.save();c.translate(b.x*T+T/2,b.y*T+T/2);c.rotate(b.dir*Math.PI/2);
  c.fillStyle=PAL.belt;c.fillRect(-T/2,-T/2+5,T,T-10);
  c.fillStyle=PAL['belt-rail'];c.fillRect(-T/2,-T/2+3,T,3);c.fillRect(-T/2,T/2-6,T,3);
  c.save();c.beginPath();c.rect(-T/2,-T/2+6,T,T-12);c.clip();
  const off=((time*(S?beltSpeed():2)*T)%(T/2));
  c.strokeStyle=PAL['belt-chev'];c.lineWidth=3;
  for(let k=-1;k<3;k++){const x0=-T/2+off+k*T/2-4;c.beginPath();c.moveTo(x0-5,-8);c.lineTo(x0+3,0);c.lineTo(x0-5,8);c.stroke();}
  c.restore();c.restore();
}
function drawTunnel(c,b,preview){
  const out=b.role==='out';
  c.save();c.translate(b.x*T+T/2,b.y*T+T/2);c.rotate(b.dir*Math.PI/2);
  c.fillStyle=PAL.belt;c.fillRect(-T/2,-T/2+5,T,T-10);
  const mx=out?-T/2+2:-2;
  rr(c,mx,-T/2+3,T/2,T-6,7);c.fillStyle='#07090c';c.fill();c.strokeStyle=PAL['m-tunnel'];c.lineWidth=3;c.stroke();
  c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=2;
  const ax=out?8:-10;c.beginPath();c.moveTo(ax-4,-6);c.lineTo(ax+3,0);c.lineTo(ax-4,6);c.stroke();
  c.restore();
  if(!preview&&b.role==='in'&&!b.partner)dot(c,b.x*T+T-8,b.y*T+8,PAL.bad);
}
function drawBuilding(c,b,time,preview){
  if(!preview&&drag&&drag.mode==='move'&&drag.b===b)return;
  const px=b.x*T,py=b.y*T,cx=px+T/2,cy=py+T/2;
  if(b.type==='splitter'){drawSplitter(c,b);return;}
  if(b.type==='belt'){if(!preview)b.cv=beltCurve(b);drawBelt(c,b,time);return;}
  if(b.type==='tunnel'){drawTunnel(c,b,preview);return;}
  if(b.type==='storage'){
    plate(c,px,py,PAL['m-store'],PAL['m-store-edge']);
    c.strokeStyle='rgba(154,132,102,.4)';c.lineWidth=1.5;c.beginPath();c.moveTo(px+8,py+8);c.lineTo(px+T-8,py+T-8);c.moveTo(px+T-8,py+8);c.lineTo(px+8,py+T-8);c.stroke();
    nub(c,b,PAL['m-store-edge']);
    const n=b.store?b.store.length:0;
    if(!preview){c.fillStyle='rgba(0,0,0,.55)';rr(c,px+8,py+T-12,T-16,4,2);c.fill();c.fillStyle=n>=STORE_CAP?PAL.bad:PAL['m-tunnel'];if(n){rr(c,px+8,py+T-12,Math.max(4,(T-16)*n/STORE_CAP),4,2);c.fill();}
      if(n){drawItem(c,b.store[0],cx,cy-3,7);c.fillStyle=PAL['text-1'];c.font=`700 9px ${FONT_UI}`;c.textAlign='right';c.textBaseline='top';c.fillText(n,px+T-6,py+5);}}
    c.lineWidth=1;return;}
  if(b.type==='lab'){plate(c,px,py,'#1d2f3d',PAL.info);
    c.save();c.translate(cx,cy);c.strokeStyle=PAL.info;c.lineWidth=2.2;c.lineJoin='round';c.beginPath();c.moveTo(-4,-10);c.lineTo(4,-10);c.moveTo(-3,-10);c.lineTo(-3,-3);c.lineTo(-9,8);c.quadraticCurveTo(-10,11,-7,11);c.lineTo(7,11);c.quadraticCurveTo(10,11,9,8);c.lineTo(3,-3);c.lineTo(3,-10);c.stroke();
    const n=b.packs?Object.values(b.packs).reduce((a,v)=>a+v,0):0;if(n||preview){c.fillStyle=PAL.info;c.globalAlpha*=.75;c.beginPath();c.moveTo(-7.5,6);c.lineTo(7.5,6);c.lineTo(8.5,9);c.quadraticCurveTo(9,10,7,10);c.lineTo(-7,10);c.quadraticCurveTo(-9,10,-8.5,9);c.fill();}c.restore();
    if(!preview&&b.timer>0){c.fillStyle='rgba(0,0,0,.5)';rr(c,px+8,py+T-11,T-16,3.5,1.75);c.fill();c.fillStyle=PAL.info;rr(c,px+8,py+T-11,Math.max(3.5,(T-16)*Math.min(1,b.timer/LAB_TIME)),3.5,1.75);c.fill();}
    return;}
  if(b.type==='depot'){plate(c,px,py,PAL.hub,PAL.accent);c.strokeStyle=PAL.accent;c.lineWidth=2.4;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(cx,cy-9);c.lineTo(cx,cy+3);c.moveTo(cx-5,cy-2);c.lineTo(cx,cy+3);c.lineTo(cx+5,cy-2);c.moveTo(cx-9,cy+4);c.lineTo(cx-9,cy+9);c.lineTo(cx+9,cy+9);c.lineTo(cx+9,cy+4);c.stroke();return;}
  const col={miner:['m-drill','m-drill-edge'],smelter:['m-smelt','m-smelt-edge'],assembler:['m-asm','m-asm-edge']}[b.type];
  if(!col)return;
  plate(c,px,py,PAL[col[0]],PAL[col[1]]);
  nub(c,b,PAL[col[1]]);
  if(b.type==='miner'){
    const spin=b.outQ.length?0:time*6*(S?minerMult():1);
    c.save();c.translate(cx,cy);c.rotate(spin);c.strokeStyle='#c7d3df';c.lineWidth=3;c.lineCap='round';
    for(let k=0;k<3;k++){c.rotate(Math.PI*2/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,-10);c.stroke();}
    c.restore();c.fillStyle='#c7d3df';c.beginPath();c.arc(cx,cy,3.5,0,7);c.fill();
    if(!preview)drawItem(c,b.ore,px+11,py+11,4.5);
  }else if(b.type==='smelter'){
    const on=!!b.cur;c.fillStyle=on?'#ffb347':'#5a3a28';rr(c,cx-9,cy-7,18,14,4);c.fill();
    if(on){c.fillStyle='rgba(255,130,50,.32)';c.beginPath();c.arc(cx,cy,14+Math.sin(time*10)*1.5,0,7);c.fill();}
    c.fillStyle='#1d1310';c.fillRect(cx-6,cy-2,12,3);
  }else{drawItem(c,b.recipe,cx,cy-1,9.5);}
  if(!preview){
    let prog=0;
    if(b.type==='miner')prog=b.timer/MINER_TIME;
    if(b.type==='smelter'&&b.cur)prog=b.timer/SMELT[b.cur].time;
    if(b.type==='assembler'&&b.working)prog=b.timer/RECIPES[b.recipe].time;
    if(prog>0){c.fillStyle='rgba(0,0,0,.5)';rr(c,px+8,py+T-11,T-16,3.5,1.75);c.fill();c.fillStyle=PAL.good;rr(c,px+8,py+T-11,Math.max(3.5,(T-16)*Math.min(1,prog)),3.5,1.75);c.fill();}
    const blocked=b.outQ&&b.outQ.length>=(b.type==='miner'?1:2);
    if(blocked)dot(c,px+T-8,py+8,b.type==='miner'?PAL.warn:PAL.bad);
  }
}
// placement pop / removal fade (design skill §7)
function popScale(b){
  if(!b.born||UI.reduced())return 1;const k=(NOW()-b.born)/220;if(k>=1){b.born=0;return 1;}
  return k<.6?.6+.48*(k/.6):1.08-.08*((k-.6)/.4);
}
function drawWithPop(c,b,time){
  const s=popScale(b);
  if(s===1){drawBuilding(c,b,time);return;}
  const cx=b.x*T+T/2,cy=b.y*T+T/2;c.save();c.translate(cx,cy);c.scale(s,s);c.translate(-cx,-cy);drawBuilding(c,b,time);c.restore();
}
function itemPos(b,it){
  const cx=b.x*T+T/2,cy=b.y*T+T/2;
  if(b.type==='tunnel'){
    if(b.role==='in'&&it.p>=.5)return null;
    if(b.role!=='in'&&it.p<.5)return null;
  }
  if(b.type==='splitter'&&it.p>=.5)return[cx,cy];
  if(b.type==='belt'&&b.cv>=0&&it.ed===b.cv)return curvePt(b,b.cv,Math.max(0,Math.min(1,it.p)));
  if(it.p<.5){const ex=cx-DX[it.ed]*T/2,ey=cy-DY[it.ed]*T/2,k=it.p*2;return[ex+(cx-ex)*k,ey+(cy-ey)*k];}
  const k=(it.p-.5)*2;return[cx+DX[b.dir]*T/2*k,cy+DY[b.dir]*T/2*k];
}
function render(){
  const c=ctx;c.setTransform(DPR,0,0,DPR,0,0);
  c.fillStyle=PAL['world-void'];c.fillRect(0,0,VW*T,VH*T);
  let sx=0,sy=0;if(S.shake>0&&!UI.reduced()){sx=(Math.random()-.5)*8*S.shake;sy=(Math.random()-.5)*8*S.shake;}
  c.translate(sx,sy);c.scale(cam.z,cam.z);c.translate(-cam.x*T,-cam.y*T);
  c.drawImage(terrainCanvas,0,0);
  const time=S.time,now=NOW();
  { // hub, pulses on delivery
    const px=HX*T,py=HY*T,s=3*T,pk=S.hubPulse?Math.max(0,1-(now-S.hubPulse)/160):0,sc=1+.05*pk;
    c.save();c.translate(px+s/2,py+s/2);c.scale(sc,sc);c.translate(-px-s/2,-py-s/2);
    rr(c,px+4,py+4,s-8,s-8,12);c.fillStyle=PAL.hub;c.fill();c.strokeStyle=PAL.accent;c.lineWidth=3;c.stroke();c.lineWidth=1;
    c.save();rr(c,px+10,py+10,s-20,s-20,8);c.clip();
    c.strokeStyle='rgba(245,184,65,.16)';c.lineWidth=8;for(let k=-6;k<8;k++){c.beginPath();c.moveTo(px+k*18,py);c.lineTo(px+k*18+s,py+s);c.stroke();}c.restore();
    c.fillStyle=PAL.accent;c.font=`700 20px ${FONT_DISPLAY}`;c.textAlign='center';c.textBaseline='middle';c.fillText('HUB',px+s/2,py+s/2);
    if(pk>0){c.strokeStyle=`rgba(245,184,65,${.5*pk})`;c.lineWidth=2;rr(c,px+4-6*(1-pk),py+4-6*(1-pk),s-8+12*(1-pk),s-8+12*(1-pk),14);c.stroke();c.lineWidth=1;}
    c.restore();
  }
  for(const b of S.bs)if(LIGHT(b.type))drawWithPop(c,b,time);
  for(const b of S.bs)if(!LIGHT(b.type))drawWithPop(c,b,time);
  for(const b of S.bs){
    if(b.items){for(const it of b.items){const p=itemPos(b,it.p>1?{...it,p:1}:it);drawItem(c,it.t,p[0],p[1],7);}}
    else if(b.item){const p=itemPos(b,b.item);if(p)drawItem(c,b.item.t,p[0],p[1],7);}
  }
  // removal ghosts shrink and fade
  if(S.fx&&S.fx.length){S.fx=S.fx.filter(f=>now-f.t<170);for(const f of S.fx){const k=(now-f.t)/170,cx=f.b.x*T+T/2,cy=f.b.y*T+T/2;
    c.save();c.globalAlpha=1-k;c.translate(cx,cy);c.scale(1-.25*k,1-.25*k);c.translate(-cx,-cy);drawBuilding(c,f.b,time,true);c.restore();}}
  if(S.mode==='lh'){
    const P=LH.P,cost=plotCost(),vx0=cam.x,vy0=cam.y,vx1=cam.x+VW/cam.z,vy1=cam.y+VH/cam.z;
    for(let b=0;b<H/P;b++)for(let a=0;a<W/P;a++){
      if(S.owned.has(a+','+b))continue;
      c.fillStyle=PAL.fog;c.fillRect(a*P*T,b*P*T,P*T,P*T);
      if(buyable(a,b)){
        c.strokeStyle='rgba(245,184,65,.5)';c.lineWidth=2;c.setLineDash([6,6]);c.strokeRect(a*P*T+3,b*P*T+3,P*T-6,P*T-6);c.setLineDash([]);
        // label centered in the visible part of the plot, so it never clips at the screen edge
        const x0=Math.max(a*P,vx0),x1=Math.min((a+1)*P,vx1),y0=Math.max(b*P,vy0),y1=Math.min((b+1)*P,vy1);
        if(x1-x0<2.4||y1-y0<1.4)continue;
        const mx=(x0+x1)/2*T,my=(y0+y1)/2*T,ok=canAfford(cost);
        c.font=`700 15px ${FONT_DISPLAY}`;const ents=Object.entries(cost),seg=ents.map(([k,n])=>c.measureText(String(n)).width+26);const w=seg.reduce((a,b)=>a+b,0)+34;
        c.fillStyle='rgba(12,16,21,.9)';rr(c,mx-w/2,my-17,w,34,17);c.fill();c.strokeStyle=ok?PAL.accent:PAL['line-2'];c.lineWidth=1.5;c.stroke();
        c.strokeStyle=ok?PAL.accent:PAL['text-2'];c.lineWidth=2;c.beginPath();c.moveTo(mx-w/2+12,my);c.lineTo(mx-w/2+22,my);c.moveTo(mx-w/2+17,my-5);c.lineTo(mx-w/2+17,my+5);c.stroke();
        let px=mx-w/2+30;c.textAlign='left';c.textBaseline='middle';
        for(let q=0;q<ents.length;q++){const [k,n]=ents[q];drawItem(c,k,px+8,my,7);c.fillStyle=(S.stock[k]||0)>=n?PAL.accent:PAL['text-2'];c.fillText(String(n),px+18,my+1);px+=seg[q];}
      }
    }
    c.lineWidth=1;
  }
  if(tool==='tunnel'){
    c.strokeStyle='rgba(201,163,74,.7)';c.lineWidth=2;c.setLineDash([4,4]);
    for(const b of S.bs)if(b.type==='tunnel'&&b.role==='in'&&b.partner){c.beginPath();c.moveTo(b.x*T+T/2,b.y*T+T/2);c.lineTo(b.partner.x*T+T/2,b.partner.y*T+T/2);c.stroke();}
    c.setLineDash([]);c.lineWidth=1;
  }
  if(drag&&drag.mode==='mine'&&NOW()-drag.t0>=120){const q=drag.p,cx=(q.x+.5)*T,cy=(q.y+.5)*T;
    c.strokeStyle='rgba(0,0,0,.45)';c.lineWidth=4;c.beginPath();c.arc(cx,cy,T*.42,0,7);c.stroke();
    c.strokeStyle=PAL.accent;c.lineCap='round';c.beginPath();c.arc(cx,cy,T*.42,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,drag.acc/HAND_T));c.stroke();c.lineCap='butt';c.lineWidth=1;}
  else if(!S.bs.length&&!(S.dug>=6)&&!S.over){if(!S.hint||cell(S.hint.x,S.hint.y).b){let best=null,bd=1e9;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){const t=S.grid[y][x];if(t.t==='iron'&&!t.b&&owns(x,y)){const d=Math.hypot(x-HX-1,y-HY-1);if(d<bd){bd=d;best={x,y};}}}S.hint=best;}
    if(S.hint){const q=S.hint,cx=(q.x+.5)*T,cy=(q.y+.5)*T,k=UI.reduced()?0:(now/900)%1;
      c.strokeStyle=PAL.accent;c.globalAlpha=1-k;c.lineWidth=2.5;c.beginPath();c.arc(cx,cy,T*(.4+k*.35),0,7);c.stroke();c.globalAlpha=1;
      c.font=`700 12px ${FONT_DISPLAY}`;c.textAlign='center';c.textBaseline='middle';const lw=c.measureText('HOLD').width+14;
      c.fillStyle='rgba(12,16,21,.9)';rr(c,cx-lw/2,cy-T*.95-10,lw,20,10);c.fill();c.fillStyle=PAL.accent;c.fillText('HOLD',cx,cy-T*.95);c.lineWidth=1;}}
  // selection ring (breathing)
  if(sel&&S.bs.includes(sel)){const br=UI.reduced()?0:Math.sin(now/260)*1.5;c.strokeStyle=PAL.accent;c.lineWidth=2.5;rr(c,sel.x*T-1-br,sel.y*T-1-br,T+2+2*br,T+2+2*br,10);c.stroke();c.lineWidth=1;}
  else if(sel&&sel.type==='hub'){c.strokeStyle=PAL.accent;c.lineWidth=2.5;rr(c,HX*T-2,HY*T-2,3*T+4,3*T+4,14);c.stroke();c.lineWidth=1;}
  if(drag&&drag.mode==='move'){const d=drag,b=d.b,ok=canMoveTo(b,d.to.x,d.to.y);
    c.strokeStyle=PAL['line-2'];c.setLineDash([4,4]);c.lineWidth=2;rr(c,d.from.x*T+3,d.from.y*T+3,T-6,T-6,8);c.stroke();c.setLineDash([]);
    c.save();c.globalAlpha=.85;c.translate((d.to.x+.5)*T,(d.to.y+.5)*T);c.scale(1.1,1.1);c.translate(-(d.to.x+.5)*T,-(d.to.y+.5)*T);
    c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=14;c.shadowOffsetY=6;
    drawBuilding(c,Object.assign({},b,{x:d.to.x,y:d.to.y,items:[],item:null,store:b.store?[]:undefined}),time,true);c.restore();
    c.strokeStyle=ok?PAL.accent:PAL.bad;c.lineWidth=2.5;rr(c,d.to.x*T,d.to.y*T,T,T,9);c.stroke();c.lineWidth=1;}
  // belt path being drawn: ghosts until release
  if(drag&&drag.mode==='path'&&!(drag.tapOn&&drag.path.length===1)){
    for(const t of pathPlan(drag.path)){if(t.skip)continue;
      c.globalAlpha=t.short?.35:.7;drawBelt(c,{type:'belt',x:t.x,y:t.y,dir:t.dir,items:[]},time);c.globalAlpha=1;
      c.strokeStyle=t.short?PAL.bad:'rgba(245,184,65,.9)';c.lineWidth=2;rr(c,t.x*T+1,t.y*T+1,T-2,T-2,8);c.stroke();c.lineWidth=1;}
  }else
  // ghost
  if(hover&&BUILD.includes(tool)&&!S.over&&owns(hover.x,hover.y)){
    const {x,y}=hover,ok=canPlace(x,y,tool);
    let ox=0;if(S.bad&&now-S.bad.t<200&&S.bad.x===x&&S.bad.y===y&&!UI.reduced())ox=Math.sin((now-S.bad.t)/200*Math.PI*6)*4;
    c.save();c.translate(ox,0);c.globalAlpha=.55;drawBuilding(c,makeGhost(x,y),time,true);c.globalAlpha=1;
    c.strokeStyle=ok?'rgba(245,184,65,.9)':PAL.bad;c.lineWidth=2;rr(c,x*T+1,y*T+1,T-2,T-2,8);c.stroke();c.lineWidth=1;c.restore();
  }else if(hover&&tool==='delete'&&!S.over){const {x,y}=hover;c.strokeStyle=PAL.bad;c.lineWidth=2;c.setLineDash([5,4]);rr(c,x*T+2,y*T+2,T-4,T-4,8);c.stroke();c.setLineDash([]);c.lineWidth=1;}
  // in-world numbers (+$) float up and fade
  for(const f of S.floats){
    const k=1-f.life/f.max,a=Math.min(1,f.life/f.max*2.5),dy=k*28;
    c.globalAlpha=a;c.font=`700 14px ${FONT_DISPLAY}`;c.textAlign='center';c.textBaseline='middle';
    const fx=Math.max(30,Math.min(W*T-30,f.x));
    c.lineWidth=4;c.strokeStyle='rgba(8,11,15,.9)';c.strokeText(f.text,fx,f.y-dy);c.fillStyle=f.color;c.fillText(f.text,fx,f.y-dy);c.globalAlpha=1;c.lineWidth=1;
  }
}
function makeGhost(x,y){
  let role='in';
  if(tool==='tunnel')for(let k=1;k<=TUNNEL_RANGE;k++){const o=cell(x-DX[gdir]*k,y-DY[gdir]*k)?.b;if(o&&o.type==='tunnel'&&o.dir===gdir){if(o.role==='in'&&(!o.partner||o.partner.x===x&&o.partner.y===y))role='out';break;}}
  return {type:tool,x,y,dir:gdir,outQ:[],inQ:[],inv:{},recipe,filters:splitTpl,ore:ORE[cell(x,y).t]||'ironOre',timer:0,item:null,role,partner:1,store:[]};
}

// =========================================================================
// UI — composed only from design/ui.js components (see the throughput-design skill)
// =========================================================================
const $=id=>document.getElementById(id);
const BUILD=['belt','miner','smelter','assembler','splitter','tunnel','storage','lab','depot'];
const ROTATABLE=['belt','miner','smelter','assembler','tunnel','storage'];
const NAME={lab:'Lab',belt:'Belt',miner:'Drill',smelter:'Smelter',assembler:'Assembler',splitter:'Splitter',tunnel:'Tunnel',storage:'Storage',depot:'Depot',delete:'Remove',inspect:'Select',hub:'Hub'};
const TOOL_INFO={
  lab:'Feed it <b>data packs</b>. It turns them into research.',
  belt:'Drag to lay a line. <b>2 items</b> per tile.',
  miner:'Place on ore. Drag from it to aim the <b>arrow</b>.',
  smelter:'Ore in, plate / wire / glass out.',
  assembler:'Makes one <b>recipe</b>. Drag from it to aim the output.',
  splitter:'Shares items out its other sides. Set a <b>filter</b> per side.',
  tunnel:'Two tunnels, same direction, up to <b>4 tiles</b> apart.',
  storage:'Holds <b>60</b> items. Releases when there is room.',
  depot:'Takes deliveries like the hub, anywhere.',
  delete:'Tap or drag to remove. <b>Full refund.</b>',
  inspect:'Tap a building to see and change it.'};
let sel=null;
const f1=x=>Number(x.toFixed(1));
function fmtT(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function fmtS(s){return s<60?s.toFixed(1)+'s':fmtT(s);}
const G=(n,c)=>UI.icon(n,c);
function itemImg(t,cls){return `<img alt="${ITEMS[t].name}" src="${ICON[t]}"${cls?` class="${cls}"`:''}>`;}
function notify(lead,text,kind){UI.toast(lead,text,kind);}

// ---------- dock ----------
function toolLocked(id){return S.mode==='lh'&&!S.tools.includes(id)&&BUILD.includes(id);}
function buildTools(){
  const dock=$('dock');dock.innerHTML='';
  const slot=(id)=>{
    const t=TOOLS.find(x=>x.id===id);const locked=toolLocked(id);
    const art=id==='delete'?G('trash'):id==='inspect'?G('pointer'):`<img alt="" src="${toolIcon(id,id==='assembler'?recipe:'')}">`;
    const b=UI.h(`<button class="tool${id==='delete'?' tool--danger':''}${locked?' is-locked':''}" data-tool="${id}" aria-label="${NAME[id]}" ${locked?'style="opacity:.4"':''}>
      ${art}<span class="lbl">${NAME[id]}</span>${BCOST[id]?`<span class="cost">${Object.entries(BCOST[id]).slice(0,2).map(([k,n])=>`${n}<img alt="" src="${ICON[k]}">`).join('')}</span>`:''}${locked?`<span class="lock">${G('lock','glyph glyph--sm')}</span>`:''}<span class="kbd">${t?t.key:''}</span></button>`);
    let lp=0,lpFired=false;
    b.title=NAME[id]+(t?` (${t.key})`:'');
    // activate on finger-up (not click): a tiny wobble or the dock's scroll can't swallow the tap
    let down=null;
    const pick=()=>{
      if(locked){UI.info(b,`Research <b>${NAME[id]}</b> in the book.`);return;}
      if(id==='assembler'){setTool('assembler');UI.sound('tick');openRecipePicker(null);return;}
      setTool(id==='delete'&&tool==='delete'?'inspect':id);UI.sound('tick');};
    b.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,t:performance.now()};lpFired=false;clearTimeout(lp);lp=setTimeout(()=>{lpFired=true;UI.haptic(12);UI.info(b,TOOL_INFO[id]);},450);});
    b.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>12){down=null;clearTimeout(lp);}});
    b.addEventListener('pointerup',e=>{clearTimeout(lp);const d=down;down=null;if(!d||lpFired)return;e.preventDefault();b._upAt=performance.now();pick();});
    ['pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>{clearTimeout(lp);if(ev==='pointercancel')down=null;}));
    b.addEventListener('contextmenu',e=>e.preventDefault());
    b.addEventListener('click',e=>{if(lpFired||performance.now()-(b._upAt||0)<600){e.preventDefault();return;}pick();}); // keyboard / assistive tech
    return b;
  };
  dock.append(slot('inspect'),UI.h('<span class="dock__sep"></span>'));
  const sc=UI.h('<div class="dock__scroll" id="dockScroll"></div>');
  const list=S.mode==='lh'?BUILD.filter(id=>id!=='depot'||S.tools.includes('depot')||true):BUILD.filter(id=>S.tools.includes(id));
  list.forEach(id=>sc.append(slot(id)));
  dock.append(sc,UI.h('<span class="dock__sep"></span>'),slot('delete'));
}
function setTool(t){
  if(!(t==='inspect'||t==='delete'||S.tools.includes(t)))t='inspect';
  const changed=t!==tool;tool=t;
  if(tool!=='inspect')sel=null;
  document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('is-active',b.dataset.tool===tool));
  const a=document.querySelector(`.tool[data-tool="${tool}"]`);
  if(a&&a.parentElement.id==='dockScroll'){const sc=a.parentElement,l=a.offsetLeft-sc.offsetLeft,rgt=l+a.offsetWidth;
    if(l<sc.scrollLeft)sc.scrollLeft=l-4;else if(rgt>sc.scrollLeft+sc.clientWidth)sc.scrollLeft=rgt-sc.clientWidth+4;} // no smooth scroll: it eats the next tap
  if(changed)UI.sound('tick');
  renderTray();
}

// ---------- tray (contextual bar) ----------
let trayKey='';
function selStatus(b){
  if(!b)return null;
  const busy=`${G('bolt')}${Math.round((b.util||0)*100)}%`;
  switch(b.type){
    case 'hub':return ['',`${G('target')}Deliver here`];
    case 'miner':return b.outQ.length?['bad',`${G('jam')}Jammed`]:['good',busy];
    case 'smelter':return b.outQ.length>=2?['bad',`${G('jam')}Jammed`]:b.cur?['good',busy]:['warn',`${G('warn')}No ore`];
    case 'assembler':{if(b.outQ.length>=2)return['bad',`${G('jam')}Jammed`];if(b.working)return['good',busy];
      const miss=Object.entries(RECIPES[b.recipe].in).find(([k,n])=>(b.inv[k]||0)<n);return ['warn',`Needs ${miss?itemImg(miss[0]).replace('<img','<img style="width:14px;height:14px"'):''}`];}
    case 'storage':return [b.store.length>=STORE_CAP?'bad':'',`${G('grid')}${b.store.length}/${STORE_CAP}`];
    case 'lab':{const n=Object.values(b.packs).reduce((a,v)=>a+v,0);return !S.resActive?['warn',`${G('flask')}No research`]:b.timer>0?['good',`${G('flask')}${Math.round(resProgress(S.resActive)*100)}%`]:['warn',`${G('warn')}Needs packs`];}
    case 'belt':return ['',`${b.items.length} item${b.items.length===1?'':'s'}`];
    case 'tunnel':return b.role==='out'?['','Exit']:b.partner?['good',`${G('check')}Linked`]:['bad',`${G('warn')}No exit`];
    case 'splitter':{const n=b.filters.filter(Boolean).length;return n?['',`${n} filter${n>1?'s':''}`]:['','Even split'];}
    case 'depot':return ['',`${G('target')}Delivers`];
  }
  return null;
}
function feedHTML(item){ // what one machine making `item` at full speed eats, and the machines that supply it
  const am=machMult(),rc=RECIPES[item],own=rc?60/rc.time*am:60/SMELT[SMELT_OF[item]].time*am;
  const ins=rc?Object.entries(rc.in).map(([k,n])=>[k,own*n]):[[SMELT_OF[item],own]];
  return `<div class="feed">${ins.map(([k,rt])=>{const pl=planFor(k,rt);return `<span class="feed__row">${itemImg(k)}<b>${f1(rt)}</b>/min<span class="feed__by">${G('chev','glyph glyph--sm')}<img alt="" src="${toolIcon(pl.machine,pl.machine==='assembler'?k:'')}">×${f1(pl.count)}</span></span>`;}).join('')}</div>`;
}
function detailHTML(b){
  const n=t=>ITEMS[t].name,am=machMult();
  switch(b.type){
    case 'miner':return `${itemImg(b.ore,'')} <b>${f1(60/MINER_TIME*minerMult())}</b> ore/min max`;
    case 'smelter':return b.cur?`${itemImg(SMELT[b.cur].out)} <b>${f1(60/SMELT[b.cur].time*am)}</b>/min max${feedHTML(SMELT[b.cur].out)}`:`Queue ${b.inQ.length}/4 · plate & wire 60/min, glass 30/min`;
    case 'assembler':{const r=RECIPES[b.recipe];return `${itemImg(b.recipe)} <b>${f1(60/r.time*am)}</b>/min max<div class="pop-row">${Object.entries(r.in).map(([k,v])=>`${itemImg(k)} ${b.inv[k]||0}/${v}`).join(' &nbsp; ')}</div>${feedHTML(b.recipe)}`;}
    case 'lab':{const e=Object.entries(b.packs).filter(([k,n])=>n>0);return (e.length?`<div class="pop-row">${e.map(([k,v])=>`${itemImg(k)} ${v}`).join(' &nbsp; ')}</div>`:'Empty')+(S.resActive?'':'<div>Pick a project in the book</div>');}
    case 'storage':{const c={};for(const t of b.store)c[t]=(c[t]||0)+1;return Object.keys(c).length?`<div class="pop-row">${Object.entries(c).map(([k,v])=>`${itemImg(k)} ${v}`).join(' &nbsp; ')}</div>`:'Empty';}
    case 'belt':return `Up to <b>${f1(60*beltSpeed()/BGAP)}</b>/min`;
    default:return TOOL_INFO[b.type]||'';
  }
}
function recipeChip(rec,onClick){const b=UI.h(`<button class="chip">${itemImg(rec)}<span>${ITEMS[rec].name}</span>${G('down','glyph glyph--sm')}</button>`);b.onclick=onClick;return b;}
function sidesChip(filters,onClick){
  const set=filters.map((f,d)=>f?itemImg(f).replace('<img','<img style="width:18px;height:18px"'):'').filter(Boolean);
  const b=UI.h(`<button class="chip${set.length?' chip--filter':''}">${set.length?set.join(''):`${G('any','glyph glyph--sm')}<span>Even split</span>`}${G('down','glyph glyph--sm')}</button>`);
  b.onclick=onClick;return b;
}
// keep the selection card beside its machine: above it if there is room, else below; arrow points at it
function anchorCtx(){
  const ctx=$('trayCtx');if(!ctx||!ctx.classList.contains('ctx--anchor'))return;
  const b=sel;if(!b){ctx.classList.remove('ctx--anchor','ctx--below');ctx.style.left='';ctx.style.top='';ctx._k='';return;}
  const cr=cv.getBoundingClientRect(),sr=$('stage').getBoundingClientRect();
  const w=b.type==='hub'?3:1,bx=b.type==='hub'?HX:b.x,by=b.type==='hub'?HY:b.y;
  const tx=cr.left-sr.left+((bx+w/2-cam.x)*cam.z)/VW*cr.width,ty0=cr.top-sr.top+((by-cam.y)*cam.z)/VH*cr.height,ty1=cr.top-sr.top+((by+w-cam.y)*cam.z)/VH*cr.height;
  const cw=ctx.offsetWidth,ch=ctx.offsetHeight,pad=8;
  const above=ty0-ch-12>=pad,top=above?ty0-ch-12:Math.min(sr.height-ch-64,ty1+12);
  const left=Math.max(pad+cw/2,Math.min(sr.width-pad-cw/2,tx));
  const k=Math.round(left)+'|'+Math.round(top)+'|'+above;if(ctx._k===k)return;ctx._k=k;
  ctx.style.left=left+'px';ctx.style.top=top+'px';ctx.classList.toggle('ctx--below',!above);
  ctx.style.setProperty('--ax',Math.max(18,Math.min(cw-18,tx-(left-cw/2)))+'px');
}
function renderTray(){
  const ctx=$('trayCtx');if(!ctx||!S)return;
  const b=sel&&(sel.type==='hub'||S.bs.includes(sel))?sel:null;if(!b)sel=null;
  const key=[tool,b?b.x+','+b.y+b.type:'',b?b.recipe||'':recipe,(b?(b.filters||[]):splitTpl).join()].join('|');
  const rot=$('bRot');
  const canRot=b?ROTATABLE.includes(b.type):ROTATABLE.includes(tool);
  rot.disabled=!canRot;rot.querySelector('.glyph').style.transform=`rotate(${(b?b.dir:gdir)*90}deg)`;
  if(key===trayKey){updateTrayStatus();return;}
  trayKey=key;
  const parts=[];
  if(b){
    const art=b.type==='hub'?G('target'):`<img alt="" src="${toolIcon(b.type,b.recipe)}">`;
    const pill=b.type==='hub'?`<span class="status-pill" id="selStatus"></span>`:UI.infoBtn(detailHTML(b),'Details').replace('class="info-dot"','class="status-pill status-pill--btn" id="selStatus"');
    parts.push(UI.h(`<div class="tray__name tray__name--stack">${art}<span class="nm"><span>${b.type==='assembler'?ITEMS[b.recipe].name+`<span class="ins-mini">${recipeInputs(b.recipe)}</span>`:NAME[b.type]}</span>${pill}</span></div>`));
    if(b.type==='assembler'){const c=UI.h(`<button class="chip">${G('grid','glyph glyph--sm')}<span>Recipe</span></button>`);c.onclick=()=>openRecipePicker(b);parts.push(c);}
    if(b.type==='splitter')parts.push(sidesChip(b.filters,()=>openSplitEditor(b)));
    if(b.type!=='hub'){const d=UI.h(`<button class="icon-btn" aria-label="Remove" style="color:var(--bad)">${G('trash')}</button>`);d.onclick=()=>{beginOp();remove(b.x,b.y);endOp();UI.sound('remove');sel=null;renderTray();};parts.push(d);}
  }else if(tool==='assembler')parts.push(recipeChip(recipe,()=>openRecipePicker(null)));
  else if(tool==='splitter')parts.push(sidesChip(splitTpl,()=>openSplitEditor(null)));
  else if(tool==='delete')parts.push(UI.h(`<div class="tray__name" style="color:var(--bad);padding-right:8px">${G('trash')}<span>Drag to remove</span></div>`));
  ctx.classList.toggle('is-open',parts.length>0);
  ctx.classList.remove('ctx--top');ctx.classList.toggle('ctx--anchor',!!b);
  if(!b){ctx.style.left='';ctx.style.top='';ctx._k='';ctx.classList.remove('ctx--below');}
  if(!parts.length)return;
  ctx.classList.remove('is-swap');ctx.innerHTML='';parts.forEach(p=>ctx.append(p));void ctx.offsetWidth;ctx.classList.add('is-swap');
  anchorCtx();updateTrayStatus();
}
function updateTrayStatus(){const el=$('selStatus');if(!el||!sel)return;const s=selStatus(sel);if(!s)return;el.className='status-pill'+(el.dataset.info?' status-pill--btn':'')+(s[0]?' status-pill--'+s[0]:'');if(el._h!==s[1]){el._h=s[1];el.innerHTML=s[1];}}
function rotateAction(){
  const b=sel&&S.bs.includes(sel)?sel:null;
  if(b){if(!ROTATABLE.includes(b.type))return;beginOp();record(b.x,b.y);b.dir=(b.dir+1)%4;endOp();relink();b.born=NOW();}
  else gdir=(gdir+1)%4;
  UI.sound('tick');renderTray();
}
function updateRot(){renderTray();}

// ---------- pickers ----------
function recipeInputs(k){return Object.entries(RECIPES[k].in).map(([i,n])=>`${n>1?n+'×':''}<img alt="" src="${ICON[i]}">`).join('+')+`<span class="ins-rate">${f1(60/RECIPES[k].time)}/m</span>`;}
function refreshAsmSlot(){const im=document.querySelector('.tool[data-tool="assembler"] img');if(im)im.src=toolIcon('assembler',recipe);}
function openRecipePicker(b){
  const cur=b?b.recipe:recipe;
  const locked=new Set(ALL_RECIPES.filter(k=>!S.recipes.includes(k)));
  const items=S.mode==='camp'?S.recipes:ALL_RECIPES;
  const sh=UI.sheet({title:'Recipe',iconSrc:b?toolIcon('assembler',cur):toolIcon('assembler'),sub:b?'Assembler':'New assemblers',
    info:'Inputs, then output per minute. 3-input recipes: feed three sides.',
    body:UI.itemPicker({items,cats:CATS,icon:k=>ICON[k],name:k=>ITEMS[k].name,selected:cur,locked,inputs:recipeInputs,
      onPick:k=>{if(b){if(b.recipe!==k){beginOp();record(b.x,b.y);const old=recipe;recipe=k;setRecipeOn(b);recipe=old;endOp();}}else recipe=k;
        trayKey='';renderTray();refreshAsmSlot();setTimeout(()=>sh.close(),140);}})});
}
function openSplitEditor(b){
  const cur=(b?b.filters:splitTpl).slice();let editing=null,saveDefault=false;
  const body=UI.h(`<div style="display:flex;flex-direction:column;gap:var(--s3)"></div>`);
  const cross=UI.h(`<div class="splitter-ed"></div>`);
  const pick=UI.h(`<div></div>`);
  const nbArt=d=>{if(!b)return '';const nb=cell(b.x+DX[d],b.y+DY[d])?.b;if(!nb)return '';
    if(!acceptsFrom(nb,d))return '';
    return `<span class="nb"><img alt="" src="${nb.type==='hub'?ICON.robot:toolIcon(nb.type,nb.recipe)}"></span>`;};
  const pos=[{d:3,area:'1 / 2'},{d:2,area:'2 / 1'},{d:0,area:'2 / 3'},{d:1,area:'3 / 2'}];
  const nbPos={3:'top:-8px;left:50%;transform:translateX(-50%)',1:'bottom:-8px;left:50%;transform:translateX(-50%)',2:'left:-8px;top:50%;transform:translateY(-50%)',0:'right:-8px;top:50%;transform:translateY(-50%)'};
  const isInput=d=>b&&(()=>{const nb=cell(b.x+DX[d],b.y+DY[d])?.b;return nb&&!acceptsFrom(nb,d)&&nb.dir===(d+2)%4;})();
  function drawCross(popD){
    cross.innerHTML='';
    for(const {d,area} of pos){
      const f=cur[d],inp=isInput(d);
      const s=UI.h(`<button class="side-slot${f?' is-set':''}${editing===d?' is-editing':''}${inp?' is-input':''}${popD===d?' pop':''}" style="grid-area:${area}" aria-label="${SIDE_NAMES[d]} side">
        ${f?itemImg(f):G(inp?'chev':'any')}<span>${inp?'Input':f?ITEMS[f].name.split(' ')[0]:'Any'}</span>${nbArt(d)}</button>`);
      if(inp)s.querySelector('.glyph').style.transform=`rotate(${[180,270,0,90][d]}deg)`;
      if(inp)s.disabled=true;
      s.onclick=()=>{if(inp)return;editing=editing===d?null:d;UI.sound('tick');drawCross();drawPick();if(editing!=null)requestAnimationFrame(()=>pick.scrollIntoView({behavior:UI.reduced()?'auto':'smooth',block:'start'}));};
      cross.append(s);
    }
    cross.append(UI.h(`<div class="splitter-core" style="grid-area:2 / 2"><img alt="" src="${toolIcon('splitter')}"></div>`));
  }
  function drawPick(){
    pick.innerHTML='';
    if(editing==null){pick.append(UI.h(`<p class="lede" style="text-align:center">Tap a side to filter it</p>`));return;}
    pick.append(UI.h(`<div class="section-label">${SIDE_NAMES[editing]} side</div>`));
    pick.append(UI.itemPicker({items:Object.keys(ITEMS),cats:CATS,icon:k=>ICON[k],name:k=>ITEMS[k].name,selected:cur[editing],any:{label:'Any'},
      onPick:k=>{const d=editing;cur[d]=k;editing=null;drawCross(d);drawPick();requestAnimationFrame(()=>cross.scrollIntoView({behavior:UI.reduced()?'auto':'smooth',block:'start'}));}}));
  }
  drawCross();drawPick();
  body.append(cross,pick);
  if(b){const row=UI.h(`<button class="row" style="border-radius:var(--r-md)">${G('sparkle')}<span class="row__label">Use for new splitters</span><span class="switch"></span></button>`);
    row.onclick=()=>{saveDefault=!saveDefault;row.querySelector('.switch').classList.toggle('is-on',saveDefault);UI.sound('tick');};body.append(row);}
  const foot=UI.h(`<div style="display:contents"><button class="btn btn--secondary">${G('reset')}<span>Reset</span></button><button class="btn btn--primary">${G('check')}<span>Done</span></button></div>`);
  const [bReset,bDone]=foot.querySelectorAll('button');
  const sh=UI.sheet({title:'Splitter',sub:b?'Filter each side':'New splitters',iconSrc:toolIcon('splitter'),size:'full',
    info:'An item leaves by the side set to it. Anything else shares the <b>Any</b> sides. Full machines are skipped.',body,foot});
  bReset.onclick=()=>{cur.fill(null);editing=null;drawCross();drawPick();UI.sound('tick');};
  bDone.onclick=()=>{
    if(b){beginOp();record(b.x,b.y);b.filters=cur.slice();endOp();if(saveDefault)splitTpl=cur.slice();}else splitTpl=cur.slice();
    trayKey='';renderTray();sh.close(true);UI.sound('confirm');};
}

// ---------- book (recipes, upgrades, research) ----------
function startUpgrade(id){if(S.resActive)return;S.resActive={id:'up:'+id,got:{}};notify('flask','Research started','info');UI.sound('confirm');if(S.mode==='lh')lhSave();updateUI();}
function ratesHTML(){
  const mm=minerMult(),am=machMult(),drill=60/MINER_TIME*mm,belt=60*beltSpeed()/BGAP;
  const pl=(v,w)=>`${f1(v)} ${w}${f1(v)===1?'':'s'}`;
  let h=`<div class="kv"><span class="chip chip--ghost"><img alt="" src="${toolIcon('miner')}">${f1(drill)}/min</span><span class="chip chip--ghost"><img alt="" src="${toolIcon('belt')}">${f1(belt)}/min</span></div><div class="rows">`;
  for(const k in SMELT){const s=SMELT[k],r=60/s.time*am;
    h+=`<div class="row" style="cursor:default">${itemImg(k).replace('<img','<img style="width:24px;height:24px"')}${G('chev','glyph glyph--sm')}${itemImg(s.out).replace('<img','<img style="width:24px;height:24px"')}<span class="row__label">${ITEMS[s.out].name}<small>${pl(r/drill,'drill')} per smelter</small></span><span class="row__trail">${f1(r)}/min</span></div>`;}
  const book=S.mode!=='shift'?S.recipes:ALL_RECIPES;
  for(const k of book){const r=RECIPES[k],per=60/r.time*am;
    const needs=Object.entries(r.in).map(([i,n])=>{const q=n*per;return SMELT_OF[i]?pl(q/(60/SMELT[SMELT_OF[i]].time*am),'smelter'):pl(q/(60/RECIPES[i].time*am),ITEMS[i].name.toLowerCase());}).join(' + ');
    h+=`<div class="row" style="cursor:default;min-height:60px"><span class="cell ins" style="background:none;min-height:0;padding:0;animation:none;flex-direction:row;gap:2px">${recipeInputs(k).replace(/<img /g,'<img style="width:20px;height:20px" ')}</span>${G('chev','glyph glyph--sm')}${itemImg(k).replace('<img','<img style="width:26px;height:26px"')}<span class="row__label">${ITEMS[k].name}<small>${needs}</small></span><span class="row__trail">${f1(per)}/min</span></div>`;}
  return h+'</div>';
}
function costChips(c,got){return `<span class="kv">${Object.entries(c).map(([k,n])=>`<span class="bundle">${itemImg(k)}${got?(got[k]||0)+'/':''}${n}</span>`).join('')}</span>`;}
function upgradesHTML(){
  const a=S.resActive;
  return '<div class="rows">'+UPG.map(u=>{const lv=S.upg[u.id],c=upgCostAt(lv),act=a&&a.id==='up:'+u.id;const art={belt:toolIcon('belt'),miner:toolIcon('miner'),machine:toolIcon('assembler')}[u.id];
    return `<div class="row"><img alt="" src="${art}" style="width:28px;height:28px"><span class="row__label">${u.name} <span class="lvl-tag">Lv ${lv}</span><small>${costChips(c,act?a.got:null)}</small></span>
      ${act?`<span class="status-pill status-pill--warn">${Math.round(resProgress(a)*100)}%</span>`:`<button class="btn btn--secondary btn--buy" data-up="${u.id}" ${a?'disabled':''}>${G('flask')}Research</button>`}</div>`;}).join('')+'</div>'
    +(S.bs.some(b=>b.type==='lab')?'':`<p class="lede" style="text-align:center">${G('flask','glyph glyph--sm').replace('<svg','<svg style="display:inline;vertical-align:-3px"')} Build a Lab and feed it data packs</p>`);
}
function resArt(id){if(id.startsWith('up:'))return toolIcon({belt:'belt',miner:'miner',machine:'assembler'}[id.slice(3)]);return ITEMS[id]?ICON[id]:id==='quartz'?ICON.glass:TOOLS.find(t=>t.id===id)?toolIcon(id):ICON.gear;}
function resState(x){return S.res.has(x.id)?'done':S.resActive&&S.resActive.id===x.id?'active':x.req.every(q=>S.res.has(q))?'open':'locked';}
function researchTreeHTML(selId){
  const rowH=118,h=5*rowH,X=c=>(c+.5)*100;
  let lines='';
  for(const x of RESEARCH)for(const q of x.req){const p=RESEARCH.find(y=>y.id===q);
    const x1=X(p.col),y1=p.tier*rowH+86,x2=X(x.col),y2=x.tier*rowH+8,my=(y1+y2)/2,lit=S.res.has(q);
    lines+=`<path d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}" class="rline-l${lit?' is-lit':''}" vector-effect="non-scaling-stroke"/>`;}
  const nodes=RESEARCH.map(x=>{const st=resState(x),pct=st==='active'?resProgress(S.resActive):st==='done'?1:0;
    return `<button class="rnode rnode--${st}${selId===x.id?' is-selected':''}" data-node="${x.id}" style="left:${(x.col+.5)/3*100}%;top:${x.tier*rowH}px" aria-label="${x.name}">
      <span class="rnode__art" style="--p:${Math.round(pct*360)}deg"><img alt="" src="${resArt(x.id)}"></span><span class="rnode__name">${x.name}</span>
      ${st==='done'?`<span class="rnode__mark">${G('check')}</span>`:st==='locked'?`<span class="rnode__mark rnode__mark--lock">${G('lock')}</span>`:''}</button>`;}).join('');
  return `<div class="rtree" style="height:${h}px"><svg viewBox="0 0 300 ${h}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodes}</div>`;
}
function researchDetailHTML(id){
  const x=RESEARCH.find(y=>y.id===id);if(!x)return '';
  const st=resState(x),a=st==='active'?S.resActive:null,busy=S.resActive&&S.resActive.id!==id;
  const needs=Object.entries(x.cost).map(([k,n])=>{const g=a?(a.got[k]||0):st==='done'?n:0;
    return `<div class="need-row">${itemImg(k)}<span class="need-row__l">${ITEMS[k].name}<span class="bar${g>=n?' bar--good':''}"><i style="width:${g/n*100}%"></i></span></span><span class="need-row__v">${g}/${n}</span></div>`;}).join('');
  const labs=S.bs.filter(b=>b.type==='lab').length;
  let act='';
  if(st==='open')act=busy?`<button class="btn btn--secondary btn--block" disabled>${G('flask')}<span>One project at a time</span></button>`
    :`<button class="btn btn--primary btn--block" data-start="${x.id}">${G('flask')}<span>Research</span></button>`;
  else if(st==='locked')act=`<div class="lede">${G('lock','glyph glyph--sm').replace('<svg','<svg style="display:inline;vertical-align:-3px"')} Needs ${x.req.filter(q=>!S.res.has(q)).map(q=>RESEARCH.find(y=>y.id===q).name).join(' + ')}</div>`;
  else if(st==='active')act=`<div class="lede">${G('flask','glyph glyph--sm').replace('<svg','<svg style="display:inline;vertical-align:-3px;color:var(--info)"')} ${labs?`Feed packs into your ${labs} lab${labs>1?'s':''}`:'Build a Lab and feed it packs'}</div>`;
  return `<div class="rdetail fade-in"><div class="rdetail__head"><img alt="" src="${resArt(x.id)}"><div><b>${x.name}</b><small>${x.desc}</small></div>
    <span class="status-pill${st==='done'?' status-pill--good':st==='active'?' status-pill--warn':''}">${st==='done'?G('check')+'Done':st==='active'?Math.round(resProgress(a)*100)+'%':st==='locked'?G('lock')+'Locked':'Ready'}</span></div>
    <div class="need-list">${needs}</div>${act}</div>`;
}
function startResearch(id){
  const x=RESEARCH.find(y=>y.id===id);if(!x||S.res.has(id)||S.resActive||!x.req.every(q=>S.res.has(q)))return;
  S.resActive={id,got:{}};notify('flask','Research started','info');UI.sound('confirm');lhSave();updateUI();
}
function completeResearch(){
  const id=S.resActive.id;S.resActive=null;
  if(id.startsWith('up:')){const u=id.slice(3);S.upg[u]++;notify('flask',UPG.find(x=>x.id===u).name+' Lv '+S.upg[u],'good');UI.sound('win');if(S.mode==='lh')lhSave();return;}
  const x=RESEARCH.find(y=>y.id===id);S.res.add(x.id);
  S.tools=lhTools();S.recipes=lhRecipes();if(!S.recipes.includes(recipe))recipe=S.recipes[0]||'gear';
  buildTools();setTool(tool);notify(resArt(x.id),x.name+' unlocked','good');UI.sound('win');lhSave();
}
const buyResearch=startResearch;

// ---------- production planner ----------
function planFor(item,rate){
  const am=machMult(),drill=60/MINER_TIME*minerMult();
  if(ORE_ITEMS.includes(item))return {item,rate,machine:'miner',count:rate/drill,kids:[]};
  if(SMELT_OF[item]){const ore=SMELT_OF[item];return {item,rate,machine:'smelter',count:rate/(60/SMELT[ore].time*am),kids:[planFor(ore,rate)]};}
  const rc=RECIPES[item];return {item,rate,machine:'assembler',count:rate/(60/rc.time*am),kids:Object.entries(rc.in).map(([i,n])=>planFor(i,rate*n))};
}
function plannerOn(){try{return localStorage.getItem('throughput-planner')!=='0';}catch(e){return true;}}
function planHTML(item,rate,counts){
  const tot={};
  const row=(n,d)=>{const m=n.machine,c=Math.ceil(n.count-1e-6);
    const key=m==='miner'?'miner:'+n.item:m;tot[key]=(tot[key]||0)+n.count;
    return `<div class="plan-row" style="--d:${d}">${itemImg(n.item)}<span class="plan-row__l">${ITEMS[n.item].name}<small>${counts?f1(n.rate)+'/min':(d?f1(n.rate)+'×':'')}</small></span>
      <span class="plan-row__m"><img alt="" src="${toolIcon(m,m==='assembler'?n.item:'')}">${counts?`<b>×${c}</b>`:''}</span></div>`+n.kids.map(k=>row(k,d+1)).join('');};
  const tree=row(planFor(item,rate),0);
  if(!counts)return `<div class="plan">${tree}</div>`;
  const chips=Object.entries(tot).map(([k,v])=>{const [m,ore]=k.split(':');return `<span class="chip chip--ghost"><img alt="" src="${toolIcon(m,m==='assembler'?'':'')}">${ore?itemImg(ore).replace('<img','<img style="width:16px;height:16px"'):''}×${Math.ceil(v-1e-6)}</span>`;}).join('');
  return `<div class="plan">${tree}</div><div class="kv">${chips}</div>`;
}
function plannerItems(){
  if(S.mode==='lh')return Object.keys(OBASE).filter(lhCanMake).concat(PACKS.filter(k=>S.recipes.includes(k)));
  if(S.mode==='camp')return ['plate','wire','glass'].concat(S.recipes);
  return Object.keys(OBASE).concat(PACKS);
}
function plannerPanel(){
  const el=UI.h('<div style="display:flex;flex-direction:column;gap:var(--s3)"></div>');
  const items=plannerItems();let item=plannerPanel.item&&items.includes(plannerPanel.item)?plannerPanel.item:items[items.length-1];
  const RATES=[5,10,15,20,30,40,60,90,120];let ri=plannerPanel.ri==null?1:plannerPanel.ri;
  const draw=()=>{plannerPanel.item=item;plannerPanel.ri=ri;
    el.innerHTML=`<div class="chip-row">${items.map(k=>`<button class="chip${k===item?' is-selected':''}" data-it="${k}">${itemImg(k)}</button>`).join('')}</div>
      <div class="stepper"><button class="icon-btn icon-btn--solid" data-st="-1" aria-label="Less">${G('back')}</button><span class="stepper__v"><b>${RATES[ri]}</b> ${ITEMS[item].name} / min</span><button class="icon-btn icon-btn--solid" data-st="1" aria-label="More">${G('chev')}</button></div>
      <div class="fade-in">${planHTML(item,RATES[ri],true)}</div>`;
    el.querySelectorAll('[data-it]').forEach(b=>b.onclick=()=>{item=b.dataset.it;UI.sound('tick');draw();});
    el.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{ri=Math.max(0,Math.min(RATES.length-1,ri+ +b.dataset.st));UI.sound('tick');draw();});};
  draw();return el;
}
function stockHTML(){
  const cell=k=>`<div class="cell cell--static"><img alt="" src="${ICON[k]}"><span>${ITEMS[k].name}</span><b class="cell__n">${fmtMoney(S.stock[k]||0)}</b></div>`;
  return CATS.map(c=>{const ids=c.items.filter(k=>(S.stock[k]||0)>0||['ironOre','plate','wire'].includes(k));if(!ids.length)return '';
    return `<div class="picker__group"><div class="picker__head"><i style="background:${c.color};border-radius:${c.shape==='round'?'50%':'2px'}"></i>${c.name}</div><div class="picker__grid">${ids.map(cell).join('')}</div></div>`;}).join('')
    +`<div class="section-label">${G('grid','glyph glyph--sm')}Build costs</div><div class="rows">${BUILD.filter(t=>S.tools.includes(t)).map(t=>`<div class="row" style="cursor:default"><img alt="" src="${toolIcon(t)}" style="width:28px;height:28px"><span class="row__label">${NAME[t]}</span><span class="row__trail">${bundleHTML(BCOST[t],canAfford(BCOST[t])?'':'is-short')}</span></div>`).join('')}</div>`;
}
function openBook(){
  const tail=plannerOn()?[{id:'plan',label:'Planner'}]:[{id:'rates',label:'Rates'}];
  const tabs=S.mode==='lh'?[{id:'res',label:'Research'},{id:'upg',label:'Upgrades'},{id:'stock',label:'Stock'},...tail]
    :S.mode==='shift'?[{id:'upg',label:'Upgrades'},{id:'stock',label:'Stock'},...tail]:[{id:'stock',label:'Stock'},...tail];
  let tab=openBook.tab&&tabs.some(t=>t.id===openBook.tab)?openBook.tab:tabs[0].id;
  let selRes=S.mode==='lh'?(S.resActive?S.resActive.id:(RESEARCH.find(x=>resState(x)==='open')||RESEARCH[0]).id):null;
  const body=UI.h('<div style="display:flex;flex-direction:column;gap:var(--s4)"></div>');
  const content=UI.h('<div style="display:flex;flex-direction:column;gap:var(--s3)"></div>');
  const draw=()=>{openBook.tab=tab;content.innerHTML='';
    if(tab==='plan')content.append(plannerPanel());
    else if(tab==='res'){content.innerHTML=researchTreeHTML(selRes)+researchDetailHTML(selRes);
      content.querySelectorAll('[data-node]').forEach(b=>b.onclick=()=>{selRes=b.dataset.node;UI.sound('tick');draw();requestAnimationFrame(()=>content.querySelector('.rdetail').scrollIntoView({behavior:UI.reduced()?'auto':'smooth',block:'nearest'}));});
      content.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>{startResearch(b.dataset.start);draw();});}
    else content.innerHTML=tab==='rates'?ratesHTML():tab==='stock'?stockHTML():upgradesHTML();
    content.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{startUpgrade(b.dataset.up);draw();});
    content.classList.remove('fade-in');void content.offsetWidth;content.classList.add('fade-in');};
  if(tabs.length>1)body.append(UI.seg(tabs,tab,id=>{tab=id;draw();}));
  body.append(content);draw();
  const was=S.paused;S.paused=true;updateUI();
  UI.sheet({title:S.mode==='lh'?'Station':'Factory book',size:'full',body,onClose:()=>{S.paused=was;updateUI();}});
}

// ---------- goals sheet ----------
function goalRow(item,mid,trail,rate,rateLbl,open){
  return `<div class="goal-item${open?' is-open':''}"><button class="row goal-item__head">${itemImg(item).replace('<img','<img style="width:28px;height:28px"')}<span class="row__label">${mid}</span><span class="row__trail">${trail}</span>${G('down','glyph glyph--sm goal-item__chev')}</button>
    <div class="goal-item__tree">${plannerOn()?`<div class="plan-note">${G('target','glyph glyph--sm')}<span>${rateLbl}</span><b>${f1(rate)}/min</b></div>`:`<div class="plan-note">${G('grid','glyph glyph--sm')}<span>Recipe</span></div>`}${planHTML(item,plannerOn()?rate:1,plannerOn())}</div></div>`;
}
function openGoals(){
  const body=UI.h('<div style="display:flex;flex-direction:column;gap:var(--s3)"></div>');
  let title='Goals',sub='';const bar=(p,c)=>`<div class="bar ${c||''}" style="margin-top:6px"><i style="width:${Math.min(1,p)*100}%"></i></div>`;
  let rows=[];
  if(S.mode==='camp'){const L=LEVELS[S.level];title=L.name;sub=`Outpost ${S.level+1}`;
    body.append(UI.h(`<div class="quote">${G('flag')}<span>${L.brief}</span></div>`));
    rows=S.orders.map(o=>goalRow(o.item,`${ITEMS[o.item].name}${bar(o.got/o.qty,o.got>=o.qty?'bar--good':'')}`,`${o.got}/${o.qty}`,o.qty/(L.par.time/60),`For ★ ${L.par.time}s`));
  }else if(S.mode==='shift'){title='Orders';sub=`Demand level ${level()} · next in ${fmtT(S.nextOrder)}`;
    rows=S.orders.map(o=>goalRow(o.item,`${ITEMS[o.item].name} · ${o.got}/${o.qty}${bar(o.left/o.total,o.left<20?'bar--urgent':'bar--time')}`,`<span class="kv">${bundleHTML(o.reward)}</span>`,Math.max(1,(o.qty-o.got)/Math.max(.2,o.left/60)),'To finish in time'));
  }else{title='Kessa Station';const m=MILESTONES[S.ms];sub=`Milestone ${Math.min(S.ms+1,MILESTONES.length)} of ${MILESTONES.length}`;
    body.append(UI.h(`<div class="quote">${G('flag')}<span>${S.msg}</span></div>`));
    if(m)rows.push(goalRow(m.item,`Ship ${m.n} ${ITEMS[m.item].name}${bar((S.shipped[m.item]||0)/m.n)}`,`<span class="kv">${bundleHTML(m.bonus)}</span>`,20,'Steady line'));
    rows=rows.concat(S.contracts.map(o=>goalRow(o.item,`${ITEMS[o.item].name} · ${o.got}/${o.qty}${bar(o.left/o.total,'bar--time')}`,`<span class="kv">${bundleHTML(o.bonus)}</span>`,Math.max(1,(o.qty-o.got)/Math.max(.2,o.left/60)),'To finish in time')));
  }
  rows=rows.map((h,i)=>i===0?h.replace('class="goal-item"','class="goal-item is-open"'):h);
  const list=UI.h(`<div class="goal-list">${rows.join('')}</div>`);
  list.querySelectorAll('.goal-item__head').forEach(b=>b.onclick=()=>{b.parentElement.classList.toggle('is-open');UI.sound('tick');});
  body.append(list);
  if(S.mode==='camp'){const L=LEVELS[S.level];body.append(UI.h(`<div class="tile-grid">${parTiles(S.time,buildCost(),L)}</div>`));}
  if(S.mode!=='camp'&&S.resActive)body.append(UI.h(`<div class="rdetail"><div class="rdetail__head"><img alt="" src="${resArt(S.resActive.id)}"><div><b>${S.resActive.id.startsWith('up:')?UPG.find(u=>'up:'+u.id===S.resActive.id).name:RESEARCH.find(x=>x.id===S.resActive.id).name}</b><small>Research · feed labs</small></div><span class="status-pill status-pill--warn">${Math.round(resProgress(S.resActive)*100)}%</span></div>${costChips(resCost(S.resActive.id),S.resActive.got)}</div>`));
  if(S.mode==='shift')body.append(UI.h(`<div class="tile-grid"><div class="stat-tile"><span class="k">${G('flag')}Misses left</span><span class="v">${S.maxStrikes-S.strikes}<small>of ${S.maxStrikes}</small></span></div><div class="stat-tile"><span class="k">${G('check')}Shipped</span><span class="v">${S.completed}</span></div></div>`));
  UI.sheet({title,sub,body,size:'full'});
}
function parTiles(t,c,L,rec){
  const tHit=t<=L.par.time,cHit=c<=L.par.cost;
  return `<div class="stat-tile${tHit&&rec?' is-hit':''}"><span class="k">${G('star')}${G('clock')}Time par ${L.par.time}s</span><span class="v">${fmtS(t)}${rec&&rec.t!=null?`<small>best ${fmtS(rec.t)}</small>`:''}</span></div>
    <div class="stat-tile${cHit&&rec?' is-hit':''}"><span class="k">${G('star')}${G('grid')}Parts par ${L.par.cost}</span><span class="v">${c}${rec&&rec.c!=null?`<small>best ${rec.c}</small>`:''}</span></div>`;
}

// ---------- HUD ----------
function goalChip(img,val,pct,cls,barCls){return `<button class="goal ${cls||''}">${img}<span class="gl"><span class="gv">${val}</span><span class="bar ${barCls||''}"><i style="width:${Math.round(pct*100)}%"></i></span></span></button>`;}
function ghostChip(inner,cls){return `<button class="goal goal--ghost ${cls||''}">${inner}</button>`;}
function updateHud(){
  // stockpile pill: shows what the active tool costs (have / need), else the basics
  const need=BUILD.includes(tool)?BCOST[tool]:null,keys=need?Object.keys(need):(S.stock.plate?['ironOre','plate']:['ironOre']);
  const sh=keys.slice(0,2).map(k=>`<span class="stk${need&&(S.stock[k]||0)<need[k]?' is-short':''}">${itemImg(k)}<b>${fmtMoney(S.stock[k]||0)}</b></span>`).join('');
  const sp=$('vStock');if(sp._h!==sh){sp._h=sh;sp.innerHTML=sh;}
  let h='';
  if(S.mode==='camp'){const L=LEVELS[S.level];
    h+=S.orders.map(o=>goalChip(itemImg(o.item),`${o.got}<small>/${o.qty}</small>`,o.got/o.qty,o.got>=o.qty?'is-done':'')).join('');
    const tH=S.time<=L.par.time,cH=buildCost()<=L.par.cost;
    h+=`<button class="goal goal--ghost goal--stack"><span class="${tH?'hit':''}">${G('clock','glyph glyph--sm')}${fmtS(S.time)}<small>/${L.par.time}s</small></span><span class="${cH?'hit':''}">${G('grid','glyph glyph--sm')}${buildCost()}<small>/${L.par.cost}</small></span></button>`;
  }else if(S.mode==='shift'){
    h+=S.orders.map(o=>goalChip(itemImg(o.item),`${o.got}<small>/${o.qty} · ${fmtT(o.left)}</small>`,o.got/o.qty,o.left<20?'is-urgent':'')).join('');
    h+=ghostChip([0,1,2].map(i=>`<span style="width:8px;height:8px;border-radius:2px;background:${i<S.maxStrikes-S.strikes?'var(--good)':'var(--bad)'}"></span>`).join(''));
  }
  if(S.mode==='shift'&&S.resActive)h+=goalChip(`<span style="position:relative;display:grid"><img alt="" src="${resArt(S.resActive.id)}"><span style="position:absolute;right:-5px;bottom:-5px;color:var(--info)">${G('flask','glyph glyph--sm')}</span></span>`,`${Math.round(resProgress(S.resActive)*100)}<small>%</small>`,resProgress(S.resActive),'goal--res');
  if(S.mode==='lh'){const m=MILESTONES[S.ms];
    if(S.resActive)h+=goalChip(`<span style="position:relative;display:grid"><img alt="" src="${resArt(S.resActive.id)}"><span style="position:absolute;right:-5px;bottom:-5px;color:var(--info)">${G('flask','glyph glyph--sm')}</span></span>`,`${Math.round(resProgress(S.resActive)*100)}<small>%</small>`,resProgress(S.resActive),'goal--res');
    if(m)h+=goalChip(`<span style="position:relative;display:grid">${itemImg(m.item)}<span style="position:absolute;right:-5px;bottom:-5px;color:var(--accent)">${G('trophy','glyph glyph--sm')}</span></span>`,`${Math.min(m.n,S.shipped[m.item]||0)}<small>/${m.n}</small>`,Math.min(1,(S.shipped[m.item]||0)/m.n));
    h+=S.contracts.map(o=>goalChip(itemImg(o.item),`${o.got}<small>/${o.qty} · ${fmtT(o.left)}</small>`,o.got/o.qty,o.left<30?'is-urgent':'')).join('');
  }
  const g=$('goals');
  if(g._h!==h){g._h=h;g.innerHTML=h;g.querySelectorAll('button').forEach(b=>b.onclick=openGoals);}
}
function updateUI(){
  if(!S)return;
  updateHud();
  const bp=$('bPause');bp.innerHTML=G(S.paused?'play':'pause');bp.setAttribute('aria-label',S.paused?'Play':'Pause');bp.classList.toggle('is-active',S.paused&&!S.over);
  const bs=$('bSpeed');bs.classList.toggle('is-active',S.speed>1);bs.querySelector('.badge').hidden=S.speed<2;
  $('status').classList.toggle('is-open',S.paused&&!S.over&&!UI.current);
  updateUndo();updateTrayStatus();
  $('bRot').hidden=$('bUndo').hidden=!!screenEl;
}
function updateUndo(){const u=$('bUndo');if(u)u.disabled=!hist.length||S.over;}
function renderBook(){}
function describe(b){return detailHTML(b);}

// ---------- input ----------
let drag=null,lastBad=0;
const isMobile=()=>window.matchMedia('(max-width:760px)').matches;
window.__tile=e=>tileOf(e);
function tileOf(e){const r=cv.getBoundingClientRect();const vx=(e.clientX-r.left)/r.width*VW,vy=(e.clientY-r.top)/r.height*VH;
  const fx=cam.x+vx/cam.z,fy=cam.y+vy/cam.z;return{x:Math.floor(fx),y:Math.floor(fy),vx,vy,fx,fy};}
const AIMABLE=t=>ROTATABLE.includes(t)&&t!=='belt';
// press on a machine and drag: its output turns toward the drag (one undo step)
function aimAt(d,e){const p=tileOf(e),dx=p.fx-(d.b.x+.5),dy=p.fy-(d.b.y+.5);if(Math.hypot(dx,dy)<.55)return false;
  const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3);
  if(dir!==d.b.dir){if(!d.rec){record(d.b.x,d.b.y);d.rec=true;}d.b.dir=dir;d.b.born=NOW();gdir=dir;UI.sound('tick');UI.haptic(6);relink();trayKey='';renderTray();}
  return true;}
function clampCam(){
  cam.z=Math.max(.45,Math.min(1.6,cam.z));
  const vw=VW/cam.z,vh=VH/cam.z;
  cam.x=vw>=W?(W-vw)/2:Math.max(0,Math.min(W-vw,cam.x));
  cam.y=vh>=H?(H-vh)/2:Math.max(0,Math.min(H-vh,cam.y));
}
function zoomAt(vx,vy,nz){const wx=cam.x+vx/cam.z,wy=cam.y+vy/cam.z;cam.z=Math.max(.45,Math.min(1.6,nz));cam.x=wx-vx/cam.z;cam.y=wy-vy/cam.z;clampCam();}
const ptrs=new Map();let pinch=null;
function pinchInfo(){const [a,b]=[...ptrs.values()];const r=cv.getBoundingClientRect();
  return{d:Math.hypot(a.x-b.x,a.y-b.y),vx:((a.x+b.x)/2-r.left)/r.width*VW,vy:((a.y+b.y)/2-r.top)/r.height*VH};}
cv.addEventListener('wheel',e=>{if(!camOn())return;e.preventDefault();const p=tileOf(e);zoomAt(p.vx,p.vy,cam.z*Math.exp(-e.deltaY*.0015));},{passive:false});
function claimPlot(x,y){
  const [a,b]=plotOf(x,y);
  if(!buyable(a,b)){notify('plot','Claim a neighboring plot first');UI.sound('bad');return;}
  const cost=plotCost(),cnt={iron:0,copper:0,quartz:0,rock:0};
  for(let yy=b*LH.P;yy<(b+1)*LH.P;yy++)for(let xx=a*LH.P;xx<(a+1)*LH.P;xx++){const t=S.grid[yy][xx].t;if(t in cnt)cnt[t]++;}
  const was=S.paused;S.paused=true;updateUI();
  const chips=[cnt.iron&&`<span class="chip chip--ghost">${itemImg('ironOre')}${cnt.iron}</span>`,cnt.copper&&`<span class="chip chip--ghost">${itemImg('copperOre')}${cnt.copper}</span>`,
    cnt.quartz&&`<span class="chip chip--ghost">${itemImg('quartz')}${cnt.quartz}</span>`,cnt.rock&&`<span class="chip chip--ghost">${G('rock')}${cnt.rock}</span>`].filter(Boolean).join('');
  UI.modal({icon:'plot',title:'Claim plot',sub:'6 × 6 tiles',body:`<div class="kv" style="justify-content:center">${chips||'<span class="lede">Open ground</span>'}</div><div class="section-label" style="justify-content:center">Cost</div><div class="kv" style="justify-content:center">${bundleHTML(cost,canAfford(cost)?'':'is-short')}</div>`,dismissable:true,onClose:()=>{S.paused=was;updateUI();},
    actions:[{label:'Cancel',kind:'secondary',onClick:()=>{S.paused=was;updateUI();}},
      {label:'Claim',kind:'primary',icon:'plot',disabled:!canAfford(cost),onClick:()=>{payC(cost);S.bought++;S.owned.add(a+','+b);lhSave();UI.sound('coin');notify('plot','Plot claimed','good');S.paused=was;updateUI();}}]});
}
function act(x,y,mode,dir){
  if(!cell(x,y))return;
  if(mode==='del'){const had=cell(x,y).b&&cell(x,y).b.type!=='hub';if(remove(x,y)){UI.sound('remove');UI.haptic(8);}return had;}
  const before=cell(x,y).b;
  if(place(x,y,tool,dir)){const b=cell(x,y).b;if(b&&b!==before){b.born=NOW();UI.sound('place');UI.haptic(10);}}
  else if(NOW()-lastBad>250){lastBad=NOW();S.bad={x,y,t:NOW()};UI.sound('bad');
    const mi=BUILD.includes(tool)&&missing(BCOST[tool]);
    if(mi)notify(ICON[mi[0]],`${mi[1]} more ${ITEMS[mi[0]].name}`,'bad');
    else if(tool==='miner'&&!ORE[cell(x,y).t]&&cell(x,y).t!=='rock')notify(ICON.ironOre,'Drills go on ore','bad');}
}
// belt path → each tile points at the next one; the last keeps the drag direction
function pathPlan(path){
  const out=[];let need=0;const have=S.stock.ironOre||0;
  for(let i=0;i<path.length;i++){const q=path[i],n=path[i+1],pv=path[i-1];
    const dir=n?(n.x>q.x?0:n.x<q.x?2:n.y>q.y?1:3):pv?(q.x>pv.x?0:q.x<pv.x?2:q.y>pv.y?1:3):gdir;
    const c=cell(q.x,q.y),e=c&&c.b,skip=!c||c.t==='rock'||!owns(q.x,q.y)||(e&&e.type!=='belt');
    if(!skip&&!e)need++;
    out.push({x:q.x,y:q.y,dir,skip,short:!skip&&!e&&need>have});}
  return out;
}
function commitPath(path){
  let n=0,short=false;
  for(const t of pathPlan(path)){if(t.skip)continue;const e=cell(t.x,t.y).b;
    if(e&&e.type==='belt'){if(e.dir!==t.dir){record(t.x,t.y);e.dir=t.dir;n++;}continue;}
    if(place(t.x,t.y,'belt',t.dir)){cell(t.x,t.y).b.born=NOW();n++;}else short=true;}
  if(n){UI.sound('path',n);UI.haptic(10);}
  if(short){const mi=missing(BCOST.belt);if(mi)notify(ICON[mi[0]],`${mi[1]} more ${ITEMS[mi[0]].name}`,'bad');UI.sound('bad');}
}
// machine sounds: only for buildings on screen, each kind rate-limited, a global cap so 40 drills don't roar
const SFX_GAP={drill:320,smelt:450,craft:380,stamp:600,pack:600,lab:500};let sfxLast={},sfxWin=0,sfxN=0;
function msfx(b,name){
  if(UI.muted||!UI.machineSounds||screenEl)return;
  const now=performance.now();if(now-(sfxLast[name]||0)<SFX_GAP[name])return;
  if(now-sfxWin>1000){sfxWin=now;sfxN=0;}if(sfxN>=4)return;
  const vx=(b.x+.5-cam.x)*cam.z,vy=(b.y+.5-cam.y)*cam.z;if(vx<-1||vy<-1||vx>VW+1||vy>VH+1)return;
  sfxLast[name]=now;sfxN++;UI.sound(name);
}
function ambientTick(){
  if(!S||!S.started||S.paused||S.over||screenEl){UI.ambient(0,0);return;}
  let work=0,belts=0;for(const b of S.bs){if(b.util)work+=b.util;if(b.type==='belt'&&b.items.length)belts++;}
  UI.ambient(Math.min(1,work/10),Math.min(1,belts/24));
}
function canHand(p){const c=cell(p.x,p.y);return !!(c&&!c.b&&ORE[c.t]&&owns(p.x,p.y)&&!S.over);}
function liftStep(){
  if(!press||press.moved||!drag||ptrs.size!==1||NOW()-press.t<LIFT_MS)return;
  if(drag.mode==='aim'&&drag.rec)return; // already re-aimed: that gesture is a rotate
  if(!['aim','select','place','path','pan'].includes(drag.mode))return;
  if(drag.mode==='path'&&!(drag.tapOn&&drag.path.length===1))return;
  const b=press.b;if(!S.bs.includes(b))return;
  if(!curOps)beginOp();
  drag={mode:'move',b,from:{x:b.x,y:b.y},to:{x:b.x,y:b.y}};press=null;sel=null;trayKey='';renderTray();UI.haptic(15);UI.sound('lift');
}
function canMoveTo(b,x,y){const c=cell(x,y);if(!c||c.t==='rock'||!owns(x,y))return false;if(c.b&&c.b!==b)return false;if(b.type==='miner'&&!ORE[c.t])return false;return true;}
function dropMove(){
  const d=drag,b=d.b,{x,y}=d.to;drag=null;
  if((x!==d.from.x||y!==d.from.y)&&canMoveTo(b,x,y)){
    record(d.from.x,d.from.y);record(x,y);
    cell(d.from.x,d.from.y).b=null;cell(x,y).b=b;b.x=x;b.y=y;if(b.type==='miner')b.ore=ORE[cell(x,y).t];
    b.born=NOW();relink();UI.sound('drop');UI.haptic(10);
  }else if(x!==d.from.x||y!==d.from.y){UI.sound('bad');S.bad={x,y,t:NOW()};}
  endOp();sel=b;trayKey='';renderTray();
}
function handStep(dt){
  liftStep();
  if(drag&&drag.mode==='pend'&&NOW()-drag.t0>=280){curOps=null;drag={mode:'mine',p:drag.p,sx:drag.sx,sy:drag.sy,cx:drag.cx,cy:drag.cy,acc:0,t0:NOW()-120};UI.haptic(8);}
  if(!drag||drag.mode!=='mine')return;
  if(NOW()-drag.t0<120)return; // a quick tap is not a dig
  if(S.paused&&!S.over){S.paused=false;updateUI();}
  drag.acc+=dt;
  if(drag.acc>=HAND_T){drag.acc-=HAND_T;const o=ORE[cell(drag.p.x,drag.p.y).t];
    S.stock[o]=(S.stock[o]||0)+1;S.dug=(S.dug||0)+1;float(drag.p.x,drag.p.y,'+1',PAL.accent,.7);UI.sound('dig');UI.haptic(5);}
}
function selectAt(p){
  const b=cell(p.x,p.y)?.b||null;
  sel=b;if(b){UI.sound('tick');}renderTray();
}
cv.addEventListener('contextmenu',e=>e.preventDefault());
let press=null; // {x,y,t,moved,b}: lets a still hold on a building pick it up
const LIFT_MS=380;
cv.addEventListener('pointerdown',e=>{
  if(S.over||UI.current)return;
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  {const q=tileOf(e),hb=cell(q.x,q.y)?.b;press=ptrs.size===1&&e.button===0&&tool!=='delete'&&hb&&hb.type!=='hub'&&owns(q.x,q.y)?{x:e.clientX,y:e.clientY,t:NOW(),moved:false,b:hb}:null;}
  if(ptrs.size>1)press=null;
  if(camOn()&&ptrs.size===2){if(drag){const had=curOps&&curOps.length;drag=null;endOp();if(had)undo();}pinch={...pinchInfo(),z:cam.z};return;}
  const p=tileOf(e);
  const pre=cell(p.x,p.y)?.b;
  if(e.button===0&&pre&&AIMABLE(pre.type)&&tool!=='delete'&&tool!=='belt'&&owns(p.x,p.y)){cv.setPointerCapture(e.pointerId);beginOp();drag={mode:'aim',b:pre,p,moved:false};return;}
  if(e.button===0&&canHand(p)&&tool==='inspect'){cv.setPointerCapture(e.pointerId);drag={mode:'mine',p,sx:e.clientX,sy:e.clientY,cx:cam.x,cy:cam.y,acc:0,t0:NOW()};return;}
  if(e.button===1||(tool==='inspect'&&camOn())){cv.setPointerCapture(e.pointerId);drag={mode:'pan',sx:e.clientX,sy:e.clientY,cx:cam.x,cy:cam.y,p,moved:false};return;}
  if(!cell(p.x,p.y))return;
  cv.setPointerCapture(e.pointerId);hover=p;beginOp();
  if(e.button===2||tool==='delete'){drag={mode:'del',last:p};act(p.x,p.y,'del');return;}
  if(e.button!==0)return;
  if(S.mode==='lh'&&!owns(p.x,p.y)){drag=null;curOps=null;claimPlot(p.x,p.y);return;}
  const ex=cell(p.x,p.y).b;
  if(tool==='inspect'){drag={mode:'select',p};return;}
  if(ex){drag=tool==='belt'?{mode:'path',path:[{x:p.x,y:p.y}],last:p,tapOn:ex}:{mode:'place',last:p,start:p,tapOn:ex};return;}
  if(canHand(p)&&BUILD.includes(tool)){sel=null;drag={mode:'pend',p,sx:e.clientX,sy:e.clientY,cx:cam.x,cy:cam.y,t0:NOW()};return;}
  startPlace(p);
});
function startPlace(p){
  if(tool==='belt'){sel=null;drag={mode:'path',path:[{x:p.x,y:p.y}],last:p};return;}
  sel=null;drag={mode:'place',last:p,start:p};act(p.x,p.y,'place',gdir);
  const nb=cell(p.x,p.y).b;if(nb&&AIMABLE(nb.type))drag={mode:'aim',b:nb,p,moved:true,rec:true,placed:true};
}
cv.addEventListener('pointermove',e=>{
  if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(press&&!press.moved&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>8)press.moved=true;
  if(drag&&drag.mode==='move'){const q=tileOf(e);if(cell(q.x,q.y)&&(q.x!==drag.to.x||q.y!==drag.to.y)){drag.to={x:q.x,y:q.y};UI.haptic(3);}return;}
  if(pinch&&ptrs.size>=2){const q=pinchInfo();const wx=cam.x+pinch.vx/cam.z,wy=cam.y+pinch.vy/cam.z;
    cam.z=Math.max(.45,Math.min(1.6,pinch.z*q.d/pinch.d));cam.x=wx-q.vx/cam.z;cam.y=wy-q.vy/cam.z;pinch.vx=q.vx;pinch.vy=q.vy;clampCam();return;}
  if(drag&&drag.mode==='pan'){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>8)drag.moved=true;if(!drag.moved)return;const r=cv.getBoundingClientRect();
    cam.x=drag.cx-(e.clientX-drag.sx)/r.width*VW/cam.z;cam.y=drag.cy-(e.clientY-drag.sy)/r.height*VH/cam.z;clampCam();return;}
  if(drag&&drag.mode==='aim'){if(aimAt(drag,e))drag.moved=true;return;}
  if(drag&&drag.mode==='pend'){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<=10)return;startPlace(drag.p);if(drag.mode==='aim'){aimAt(drag,e);return;}}
  if(drag&&drag.mode==='mine'){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>12){
    if(camOn()&&tool==='inspect')drag={mode:'pan',sx:drag.sx,sy:drag.sy,cx:drag.cx,cy:drag.cy,p:drag.p,moved:true};else drag=null;}return;}
  const p=tileOf(e);const inside=!!cell(p.x,p.y);
  if(e.pointerType==='mouse'||drag)hover=inside?p:null;
  if(!drag||!inside||drag.mode==='select')return;
  if(drag.mode==='path'&&drag.tapOn&&(p.x!==drag.last.x||p.y!==drag.last.y))drag.tapOn=null;
  while(drag.last.x!==p.x||drag.last.y!==p.y){
    drag.tapOn=null;
    const dx=Math.sign(p.x-drag.last.x),dy=Math.sign(p.y-drag.last.y);
    const nx=dx?drag.last.x+dx:drag.last.x,ny=dx?drag.last.y:drag.last.y+dy;
    const d=dx>0?0:dx<0?2:dy>0?1:3;
    if(drag.mode==='path'){ // dragging back over the path shortens it
      const i=drag.path.findIndex(q=>q.x===nx&&q.y===ny);if(i>=0)drag.path.length=i+1;else drag.path.push({x:nx,y:ny});
      drag.last={x:nx,y:ny};gdir=d;UI.haptic(3);continue;}
    drag.last={x:nx,y:ny};
    if(drag.mode==='place'&&tool==='tunnel')continue;
    act(nx,ny,drag.mode,gdir);
  }
});
function endDrag(e){
  if(e)ptrs.delete(e.pointerId);
  if(ptrs.size<2)pinch=null;
  if(!drag){if(e&&e.pointerType!=='mouse')hover=null;return;}
  if(drag.mode==='move'){dropMove();press=null;if(e&&e.pointerType!=='mouse')hover=null;return;}
  if(drag.mode==='pend'){startPlace(drag.p);drag=null;endOp();renderTray();if(e&&e.pointerType!=='mouse')hover=null;return;}
  if(drag.mode==='mine'){drag=null;if(e&&e.pointerType!=='mouse')hover=null;return;}
  if(drag.mode==='pan'){if(!drag.moved&&cell(drag.p.x,drag.p.y)){if(S.mode==='lh'&&!owns(drag.p.x,drag.p.y))claimPlot(drag.p.x,drag.p.y);else selectAt(drag.p);}drag=null;return;}
  if(drag.mode==='select'){selectAt(drag.p);drag=null;endOp();return;}
  if(drag.mode==='aim'){const d=drag;drag=null;endOp();if(!d.placed&&(!d.moved||tool==='inspect')){sel=d.b;UI.sound('tick');}renderTray();if(e&&e.pointerType!=='mouse')hover=null;return;}
  if(drag.mode==='path'&&!(drag.tapOn&&drag.path.length===1)){commitPath(drag.path);drag=null;endOp();renderTray();if(e&&e.pointerType!=='mouse')hover=null;return;}
  if(drag.tapOn){const b=drag.tapOn;drag=null;curOps=null;sel=b;UI.sound('tick');renderTray();if(e&&e.pointerType!=='mouse')hover=null;return;}
  if(drag.mode==='place'&&tool==='tunnel'&&e&&drag.start){
    const p=tileOf(e),s0=drag.start;
    if(cell(p.x,p.y)&&(p.x!==s0.x||p.y!==s0.y)&&(p.x===s0.x||p.y===s0.y)){
      const d=p.x>s0.x?0:p.x<s0.x?2:p.y>s0.y?1:3;
      const sb=cell(s0.x,s0.y).b;if(sb&&sb.type==='tunnel'){record(s0.x,s0.y);sb.dir=d;}
      gdir=d;if(!cell(p.x,p.y).b||cell(p.x,p.y).b.type==='tunnel')act(p.x,p.y,'place',d);relink();
    }
  }
  drag=null;endOp();renderTray();
  if(e&&e.pointerType!=='mouse')hover=null;
}
cv.addEventListener('pointerup',e=>{mapTapT=performance.now();endDrag(e);});
cv.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;press=null;drag=null;endOp();});
cv.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hover=null;});
let mapTapT=-1e9;
window.addEventListener('keydown',e=>{
  if(UI.current||e.target.tagName==='INPUT')return;
  const k=e.key.toLowerCase();
  const t=TOOLS.find(t=>t.key.toLowerCase()===k);if(t){setTool(t.id);return;}
  if(camOn()){const mv={arrowleft:[-2,0],a:[-2,0],arrowright:[2,0],d:[2,0],arrowup:[0,-2],w:[0,-2],arrowdown:[0,2],s:[0,2]}[k];
    if(mv){e.preventDefault();cam.x+=mv[0]/cam.z;cam.y+=mv[1]/cam.z;clampCam();return;}
    if(k==='='||k==='+'){zoomAt(VW/2,VH/2,cam.z*1.2);return;}if(k==='-'){zoomAt(VW/2,VH/2,cam.z/1.2);return;}}
  if(k==='r'){if(e.shiftKey){gdir=(gdir+2)%4;}rotateAction();}
  if(k==='z'){e.preventDefault();undo();}
  if(k==='escape'){sel=null;setTool('inspect');}
  if(k===' '){e.preventDefault();togglePause();}
  if(k==='f')toggleSpeed();
  updateUI();
});
function togglePause(){if(S.over||UI.current)return;S.paused=!S.paused;UI.sound('tick');updateUI();}
function toggleSpeed(){S.speed=S.speed>1?1:2;UI.sound('tick');updateUI();}

// ---------- layout ----------
const camOn=()=>!!S&&(S.mode==='lh'||!!S.big);
function layout(){
  const st=$('stage').getBoundingClientRect();
  if(camOn()){
    const tile=isMobile()?34:42;VW=Math.max(8,st.width/tile);VH=Math.max(8,st.height/tile);
    cv.style.width=st.width+'px';cv.style.height=st.height+'px';
  }else if(S){
    VW=W;VH=H;const s=Math.min(st.width/W,st.height/H);
    cv.style.width=Math.floor(s*W)+'px';cv.style.height=Math.floor(s*H)+'px';
  }
  const w=Math.round(VW*T*DPR),h=Math.round(VH*T*DPR);if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h;
  if(camOn())clampCam();
  UI.setToastTop($('hud').getBoundingClientRect().bottom+10);
}
window.addEventListener('resize',layout);
new ResizeObserver(()=>layout()).observe($('stage'));

// ---------- screens ----------
function bestShift(){try{return +localStorage.getItem('throughput-best')||0;}catch(e){return 0;}}
function setBestShift(v){try{localStorage.setItem('throughput-best',v);}catch(e){}cloudPush();}
function totalStars(){return LEVELS.reduce((a,_,i)=>a+starsFor(i),0);}
let screenEl=null;
function showScreen(el){
  const old=screenEl;screenEl=el;UI.closeAll();
  document.body.append(el);requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('is-open')));
  if(old){old.classList.remove('is-open');setTimeout(()=>old.remove(),380);}
  if(S&&!S.over)S.paused=true;updateUI();
}
function hideScreen(){if(!screenEl)return;const el=screenEl;screenEl=null;el.classList.remove('is-open');setTimeout(()=>el.remove(),380);layout();}
function startGame(fn,paused){fn();S.started=true;hideScreen();UI.closeAll();S.paused=!!paused;sel=null;setTool(tool==='delete'?'inspect':tool);trayKey='';renderTray();updateUI();
  if(!S.bs.length&&!Object.values(S.stock).some(v=>v>0))setTimeout(()=>notify('pick','Hold ore to dig','info'),400);}

function showMenu(){
  if(S&&S.mode==='lh')lhSave();
  const camp=loadCamp(),done=LEVELS.filter((_,i)=>camp[i]).length,lh=lhLoad();
  const el=UI.h(`<div class="screen" role="main">
    <div class="screen__body">
      <div class="hero"><div class="logo">Through<span>put</span></div><div class="tagline">Build lines. Ship parts.</div></div>
      <button class="mode" id="mCamp" style="animation-delay:40ms"><span class="mode__art">${G('map')}</span><span class="mode__txt"><b>Outposts</b><span>${G('star')}${totalStars()}/${LEVELS.length*3} · ${done}/${LEVELS.length} online</span></span>${G('chev','glyph chev')}</button>
      <button class="mode" id="mShift" style="animation-delay:90ms"><span class="mode__art">${G('bolt')}</span><span class="mode__txt"><b>Quick Shift</b><span>${G('trophy')}Best ${bestShift()} orders</span></span>${G('chev','glyph chev')}</button>
      <button class="mode" id="mLong" style="animation-delay:140ms"><span class="mode__art">${G('station')}</span><span class="mode__txt"><b>Long Haul</b><span>${lh?`${G('trophy')}milestone ${Math.min(lh.ms+1,MILESTONES.length)}/${MILESTONES.length}`:`${G('sparkle')}New station`}</span></span>${G('chev','glyph chev')}</button>
      <div style="display:flex;justify-content:center;gap:var(--s2);margin-top:auto;padding-top:var(--s5)">
        ${S&&S.started?`<button class="btn btn--secondary" id="mBack">${G('play')}<span>Resume</span></button>`:''}
        <button class="icon-btn icon-btn--lg icon-btn--solid" id="mHelp" aria-label="How to play">${G('help')}</button>
        <button class="icon-btn icon-btn--lg icon-btn--solid" id="mSet" aria-label="Settings">${G('settings')}</button>
      </div>
    </div></div>`);
  showScreen(el);
  el.querySelector('#mCamp').onclick=()=>{UI.sound('tick');showLevels();};
  el.querySelector('#mShift').onclick=()=>{UI.sound('confirm');startGame(newShift,false);};
  el.querySelector('#mLong').onclick=()=>{UI.sound('confirm');startLongHaul();};
  el.querySelector('#mHelp').onclick=()=>showHelp();
  el.querySelector('#mSet').onclick=()=>showSettings();
  const back=el.querySelector('#mBack');if(back)back.onclick=()=>{hideScreen();S.paused=false;updateUI();};
}
function settingsRows(){
  const rows=UI.h(`<div class="rows">
    <button class="row" data-k="sound">${G(UI.muted?'mute':'sound')}<span class="row__label">Sound</span><span class="switch${UI.muted?'':' is-on'}"></span></button>
    <button class="row" data-k="msfx">${G('bolt')}<span class="row__label">Machine sounds<small>Hum, drills, presses</small></span><span class="switch${UI.machineSounds?' is-on':''}"></span></button>
    <button class="row" data-k="motion">${G('motion')}<span class="row__label">Reduce motion</span><span class="switch${UI.reduced()?' is-on':''}"></span></button>
    <button class="row" data-k="plan">${G('grid')}<span class="row__label">Planner<small>Shows build counts</small></span><span class="switch${plannerOn()?' is-on':''}"></span></button>
    <div class="row" style="cursor:default">${G(Cloud.ready?'check':'station')}<span class="row__label">Progress<small>${Cloud.ready?'Saved to your account':'Saved on this device'}</small></span></div></div>`);
  rows.querySelector('[data-k=sound]').onclick=e=>{UI.setMuted(!UI.muted);e.currentTarget.querySelector('.switch').classList.toggle('is-on',!UI.muted);e.currentTarget.querySelector('.glyph').outerHTML=G(UI.muted?'mute':'sound');UI.sound('tick');};
  rows.querySelector('[data-k=msfx]').onclick=e=>{UI.setMachineSounds(!UI.machineSounds);e.currentTarget.querySelector('.switch').classList.toggle('is-on',UI.machineSounds);UI.sound('tick');};
  rows.querySelector('[data-k=plan]').onclick=e=>{const on=!plannerOn();try{localStorage.setItem('throughput-planner',on?'1':'0');}catch(_){}e.currentTarget.querySelector('.switch').classList.toggle('is-on',on);UI.sound('tick');};
  rows.querySelector('[data-k=motion]').onclick=e=>{const on=!document.documentElement.classList.contains('reduce-motion');UI.setReduceMotion(on);e.currentTarget.querySelector('.switch').classList.toggle('is-on',on);UI.sound('tick');};
  return rows;
}
function showSettings(){UI.sheet({title:'Settings',body:settingsRows()});}

// campaign map
const MAP_PTS=[[76,520],[236,478],[292,392],[152,344],[62,262],[192,214],[296,138],[166,62]];
const MAP_PTS2=[[284,530],[120,488],[64,398],[206,356],[300,272],[168,206],[60,132],[190,58]];
const MAP_PTS3=[[180,540],[66,470],[160,404],[296,350],[214,270],[84,214],[150,128],[262,64]];
const MAP_PTS_BY=[MAP_PTS,MAP_PTS2,MAP_PTS3];
function routePath(pts){let d=`M${pts[0][0]},${pts[0][1]}`;
  for(let i=0;i<pts.length-1;i++){const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;
    d+=` C${p1[0]+(p2[0]-p0[0])/6},${p1[1]+(p2[1]-p0[1])/6} ${p2[0]-(p3[0]-p1[0])/6},${p2[1]-(p3[1]-p1[1])/6} ${p2[0]},${p2[1]}`;}return d;}
function mapTerrain(w){
  const g=rng(WORLDS[w||0].seed),cs=getComputedStyle(document.documentElement),v=n=>cs.getPropertyValue('--'+n).trim();let h='';
  const cols=w===2?['#5d7385','#3f5953','#8aa3b6','#223140']:w?['#5a3b32','#80564a',v('ore-copper'),'#33241f']:[v('ore-iron'),v('ore-copper'),v('ore-quartz'),v('surface-1')];
  for(let i=0;i<26;i++){const x=g()*360,y=g()*580,rx=14+g()*40,ry=8+g()*24;h+=`<ellipse cx="${x|0}" cy="${y|0}" rx="${rx|0}" ry="${ry|0}" fill="${cols[i%4]}" opacity="${(.45+g()*.4).toFixed(2)}" transform="rotate(${(g()*60-30)|0} ${x|0} ${y|0})"/>`;}
  for(const [cx,cy,n] of [[290,520,4],[60,150,5],[300,290,3],[110,420,3]])for(let k=1;k<=n;k++)h+=`<ellipse cx="${cx}" cy="${cy}" rx="${k*16}" ry="${k*11}" fill="none" stroke="${v('line')}" stroke-width="1"/>`;
  h+=`<path d="M0,372 C60,360 120,388 190,370 S300,352 360,366" fill="none" stroke="${v('world-rock-edge')}" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 9"/>`;
  h+=`<path d="M0,240 C70,250 130,226 200,238 S300,256 360,236" fill="none" stroke="${v('world-rock-edge')}" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 9"/>`;
  for(let i=0;i<40;i++){const x=g()*360,y=g()*580,r=2+g()*4;h+=`<circle cx="${x|0}" cy="${y|0}" r="${r.toFixed(1)}" fill="${v('world-rock')}"/>`;}
  return h;
}
let mapWorld=null;
function showLevels(w){
  const camp=loadCamp(),ts=totalStars();
  let cleared=0;while(cleared<LEVELS.length&&camp[cleared])cleared++;
  if(w==null)w=mapWorld!=null?mapWorld:Math.max(0,worldOf(Math.min(cleared,LEVELS.length-1)));
  if(!unlocked(WORLDS[w].from))w=0;mapWorld=w;
  const W0=WORLDS[w],pts=MAP_PTS_BY[w],A=PAL.accent,local=Math.max(0,Math.min(cleared,W0.to)-W0.from);
  let nodes='';
  LEVELS.slice(W0.from,W0.to).forEach((L,j)=>{const i=W0.from+j;
    const [x,y]=pts[j],ok=unlocked(i),rec=camp[i],st=starsFor(i,rec),item=Object.keys(L.quota)[0],isNext=ok&&!rec;
    const fill=rec?'#2a2313':ok?'#1b2a38':'#141a20',stroke=rec?A:ok?PAL.info:PAL['line-2'];
    const lx=Math.max(48,Math.min(312,x));
    const nbs=[pts[j-1],pts[j+1]].filter(Boolean),avgY=nbs.reduce((a,p)=>a+p[1],0)/nbs.length,above=avgY>y+4;
    const ny=above?y-46:y+41,sy=above?y-30:y+57;
    const hex=[0,1,2,3,4,5].map(k=>{const a=Math.PI/6+k*Math.PI/3;return (x+Math.cos(a)*22).toFixed(1)+','+(y+Math.sin(a)*22).toFixed(1);}).join(' ');
    nodes+=`<g class="onode${ok?'':' locked'}${isNext?' next':''}" data-i="${i}" ${ok?`role="button" tabindex="0" aria-label="Outpost ${i+1}, ${L.name}"`:'aria-hidden="true"'}>
      ${isNext?`<circle class="pulse" cx="${x}" cy="${y}" r="26" fill="none" stroke="${PAL.info}" stroke-width="2"/>`:''}
      <g class="hexg"><circle cx="${x}" cy="${y}" r="26" fill="transparent"/><polygon points="${hex}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
      ${ok?`<image href="${ICON[item]}" x="${x-12}" y="${y-12}" width="24" height="24"/>`:`<g transform="translate(${x-9} ${y-9}) scale(.75)" stroke="${PAL['text-3']}" fill="none" stroke-width="2.4" stroke-linecap="round">${'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'}</g>`}</g>
      ${ok?`<text x="${lx}" y="${ny}" text-anchor="middle" class="halo onode-name" fill="${PAL['text-1']}">${L.name}</text>
      <text x="${lx}" y="${sy}" text-anchor="middle" class="halo onode-stars">${[0,1,2].map(k=>`<tspan fill="${k<st?A:PAL['line-2']}">★</tspan>`).join('')}</text>`:''}
    </g>`;
  });
  const el=UI.h(`<div class="screen" role="main">
    <div class="screen__bar"><button class="icon-btn" id="lBack" aria-label="Back">${G('back')}</button><div class="screen__title">${W0.name}</div><span class="pill pill--accent">${G('star')}<span><span class="v">${ts}</span><span class="sub">/${LEVELS.length*3}</span></span></span></div>
    <div class="world-tabs"></div>
    <div class="world-tech"><b>${W0.tag}</b>${W0.tech.map(k=>`<img alt="${ITEMS[k].name}" title="${ITEMS[k].name}" src="${ICON[k]}">`).join('')}${W0.newTools.map(t=>`<img alt="${NAME[t]}" title="${NAME[t]}" src="${toolIcon(t)}">`).join('')}${w?`<span class="world-tech__size">${W0.w}×${W0.h}</span>`:''}</div>
    <div class="omap fade-in"><svg viewBox="0 0 360 600" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Outposts">
      ${mapTerrain(w)}
      <path d="${routePath(pts)}" fill="none" stroke="${PAL['line-2']}" stroke-width="3" stroke-dasharray="6 7" stroke-linecap="round"/>
      ${local>0||cleared>=W0.from?`<path d="${routePath(pts.slice(0,Math.min(local+1,pts.length)))}" fill="none" stroke="${A}" stroke-width="3.5" stroke-linecap="round"/>`:''}
      ${nodes}</svg></div></div>`);
  const tabs=WORLDS.map((x,k)=>{const ok=unlocked(x.from),st=LEVELS.slice(x.from,x.to).reduce((a,_,j)=>a+starsFor(x.from+j),0);
    return {id:String(k),label:ok?`${x.name} <small>${st}/${(x.to-x.from)*3}</small>`:`${G('lock','glyph glyph--sm')}${x.name}`};});
  const sg=UI.seg(tabs,String(w),id=>{const k=+id;if(!unlocked(WORLDS[k].from)){UI.toast('lock','Clear '+LEVELS[WORLDS[k].from-1].name+' first');showLevels(w);return;}showLevels(k);});
  el.querySelector('.world-tabs').append(sg);
  showScreen(el);
  // first time a new world opens: show what it adds
  if(w>0&&unlocked(W0.from)){let seen=[];try{seen=JSON.parse(localStorage.getItem('throughput-worlds')||'[]');}catch(e){}
    if(!seen.includes(w)){seen.push(w);try{localStorage.setItem('throughput-worlds',JSON.stringify(seen));}catch(e){}
      setTimeout(()=>UI.modal({icon:'map',title:W0.name,sub:W0.tag,
        body:`<div class="section-label" style="justify-content:center">New tech</div><div class="kv" style="justify-content:center">${W0.tech.map(k=>`<span class="chip chip--ghost">${itemImg(k)}${ITEMS[k].name}</span>`).join('')}${W0.newTools.map(t=>`<span class="chip chip--ghost"><img alt="" src="${toolIcon(t)}">${NAME[t]}</span>`).join('')}</div>
          <div class="rows" style="margin-top:var(--s3)"><div class="row" style="cursor:default">${G('move')}<span class="row__label">${W0.w} × ${W0.h} maps<small>Drag to pan, pinch to zoom</small></span></div></div>`,
        actions:[{label:'Explore',kind:'primary',icon:'map'}]}),350);}}
  el.querySelector('#lBack').onclick=()=>{UI.sound('tick');showMenu();};
  el.querySelectorAll('.onode:not(.locked)').forEach(g=>{const go=()=>{UI.sound('tick');showBrief(+g.dataset.i);};g.addEventListener('click',go);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});});
}
function showBrief(i){
  const L=LEVELS[i],rec=loadCamp()[i],item=Object.keys(L.quota)[0];
  const np=L.newp?(()=>{const n=L.newp,it=ITEMS[n]||n==='stock',t=n==='filter'?'splitter':n;
    const art=n==='stock'||n==='big'?(n==='big'?toolIcon('belt'):ICON.plate):ITEMS[n]?ICON[n]:toolIcon(t),label=n==='filter'?'Splitter filters':n==='stock'?'Tight stockpile':n==='big'?'Bigger maps':ITEMS[n]?ITEMS[n].name:NAME[t];
    return `<div class="newpiece"><img alt="" src="${art}"><b><small>New</small>${label}</b>${UI.infoBtn(NEW_PIECE[n]||TOOL_INFO[t])}</div>`;})():'';
  const body=`<div class="quote">${G('flag')}<span>${L.brief}</span></div>
    <div class="section-label">Ship to hub</div><div class="kv">${Object.entries(L.quota).map(([k,n])=>`<span class="chip">${itemImg(k)}${n} ${ITEMS[k].name}</span>`).join('')}</div>
    <div class="tile-grid">
      <div class="stat-tile${rec&&rec.t!=null&&rec.t<=L.par.time?' is-hit':''}"><span class="k">${G('star')}${G('clock')}Time par</span><span class="v">${L.par.time}s${rec&&rec.t!=null?`<small>best ${fmtS(rec.t)}</small>`:''}</span></div>
      <div class="stat-tile${rec&&rec.c!=null&&rec.c<=L.par.cost?' is-hit':''}"><span class="k">${G('star')}${G('grid')}Parts par</span><span class="v">${L.par.cost}${rec&&rec.c!=null?`<small>best ${rec.c}</small>`:''}</span></div>
      <div class="stat-tile"><span class="k">${G('grid')}Start stock</span><span class="v">${Object.keys(L.stock).length?`<span class="kv">${bundleHTML(L.stock)}</span>`:`${G('pick')}<small>by hand</small>`}</span></div>
      <div class="stat-tile"><span class="k">${G('clock')}Time limit</span><span class="v">${G('infinity')}<small>none</small></span></div>
    </div>${np}`;
  const foot=UI.h(`<button class="btn btn--primary btn--block">${G('play')}<span>Start</span></button>`);
  const sh=UI.sheet({title:L.name,sub:`Outpost ${i+1} · ${UI.stars(starsFor(i,rec)).replace('class="stars"','class="stars" style="vertical-align:-4px;transform:scale(.8);transform-origin:left"')}`,iconSrc:ICON[item],
    info:'Clock runs only while playing. Build paused, then press ▶.',body,foot});
  foot.onclick=()=>{UI.sound('confirm');sh.close(true);startGame(()=>newLevel(i),true);
    const t=L.newp==='filter'?'splitter':L.newp;if(t&&BUILD.includes(t)&&t!=='miner')setTool(t);};
}
function levelWin(){
  S.over=true;S.paused=true;clearRun();
  const i=S.level,L=LEVELS[i],t=S.time,c=buildCost(),camp=loadCamp(),prev=camp[i];
  const rec={v:REC_V,t:prev&&prev.t!=null?Math.min(prev.t,t):t,c:prev&&prev.c!=null?Math.min(prev.c,c):c};camp[i]=rec;saveCamp(camp);
  const tHit=t<=L.par.time,cHit=c<=L.par.cost,runStars=1+(tHit?1:0)+(cHit?1:0),next=i+1<LEVELS.length;
  UI.sound('win');
  UI.modal({icon:'trophy',tone:'good',title:'Outpost online',sub:L.name,
    body:`<div style="display:flex;justify-content:center">${UI.stars(runStars,{lg:true,animate:true})}</div>
      <div class="tile-grid" style="grid-template-columns:1fr 1fr">
        <div class="stat-tile${tHit?' is-hit':''}"><span class="k">${G(tHit?'check':'clock')}${L.par.time}s par</span><span class="v">${fmtS(t)}${prev&&prev.t!=null&&t<prev.t?'<small>best</small>':''}</span></div>
        <div class="stat-tile${cHit?' is-hit':''}"><span class="k">${G(cHit?'check':'grid')}${L.par.cost} parts par</span><span class="v">${c}${prev&&prev.c!=null&&c<prev.c?'<small>best</small>':''}</span></div></div>`,
    actions:[{label:'Retry',kind:'secondary',icon:'reset',onClick:()=>showBrief(i)},next?{label:'Next',kind:'primary',icon:'chev',onClick:()=>{showLevels();setTimeout(()=>showBrief(i+1),120);}}:{label:'Map',kind:'primary',icon:'map',onClick:showLevels}]});
}
function levelFail(){
  S.over=true;S.paused=true;clearRun();const i=S.level;UI.sound('fail');
  UI.modal({icon:'clock',tone:'bad',title:'Out of time',sub:LEVELS[i].name,
    body:`<div class="kv" style="justify-content:center">${S.orders.map(o=>`<span class="chip">${itemImg(o.item)}${o.got}/${o.qty}</span>`).join('')}</div>`,
    actions:[{label:'Map',kind:'secondary',icon:'map',onClick:showLevels},{label:'Retry',kind:'primary',icon:'reset',onClick:()=>showBrief(i)}]});
}
function gameOver(){
  S.over=true;clearRun();const b=bestShift();if(S.completed>b)setBestShift(S.completed);UI.sound('fail');
  UI.modal({icon:'flag',tone:'bad',title:'Shift over',sub:`${fmtT(S.time)} survived`,
    body:`<div class="tile-grid" style="grid-template-columns:1fr 1fr"><div class="stat-tile${S.completed>b?' is-hit':''}"><span class="k">${G('check')}Orders</span><span class="v">${S.completed}${S.completed>b?'<small>best</small>':''}</span></div>
      <div class="stat-tile"><span class="k">${G('target')}Delivered</span><span class="v">${fmtMoney(S.earned)}</span></div></div>`,
    actions:[{label:'Menu',kind:'secondary',icon:'home',onClick:showMenu},{label:'Again',kind:'primary',icon:'reset',onClick:()=>startGame(newShift,false)}]});
}
function showPauseMenu(){
  const was=S.paused;S.paused=true;updateUI();
  const rows=UI.h(`<div class="rows">
    <button class="row" data-a="resume">${G('play')}<span class="row__label">Resume</span></button>
    <button class="row" data-a="restart">${G('reset')}<span class="row__label">${S.mode==='lh'?'Start over':'Restart'}</span></button>
    <button class="row" data-a="book">${G('book')}<span class="row__label">${S.mode==='camp'?'Rates':S.mode==='lh'?'Research & upgrades':'Shop'}</span>${G('chev','glyph glyph--sm')}</button>
    <button class="row" data-a="help">${G('help')}<span class="row__label">How to play</span>${G('chev','glyph glyph--sm')}</button>
    <button class="row" data-a="menu">${G('home')}<span class="row__label">Main menu</span>${G('chev','glyph glyph--sm')}</button></div>`);
  const body=UI.h('<div style="display:flex;flex-direction:column;gap:var(--s3)"></div>');body.append(rows,settingsRows());
  const sh=UI.sheet({title:'Paused',body,onClose:()=>{S.paused=was;updateUI();}});
  rows.querySelector('[data-a=resume]').onclick=()=>{sh.close(true);S.paused=false;updateUI();};
  rows.querySelector('[data-a=restart]').onclick=()=>{
    if(S.mode==='camp'){sh.close(true);showBrief(S.level);}
    else if(S.mode==='shift'){sh.close(true);startGame(newShift,false);}
    else UI.modal({icon:'warn',tone:'bad',title:'Start over?',sub:'Erases Kessa Station',dismissable:true,onClose:showPauseMenu,
      actions:[{label:'Keep',kind:'secondary',onClick:showPauseMenu},{label:'Erase',kind:'danger',icon:'trash',onClick:()=>{lhClear();startLongHaul();}}]});};
  rows.querySelector('[data-a=help]').onclick=()=>showHelp(showPauseMenu);
  rows.querySelector('[data-a=book]').onclick=()=>{sh.close(true);openBook();};
  rows.querySelector('[data-a=menu]').onclick=()=>{sh.close(true);S.started=false;showMenu();};
}
function showHelp(back){
  const card=(art,title,cap)=>`<div class="stat-tile" style="flex-direction:row;align-items:center;gap:var(--s3)">${art}<span><b style="display:block">${title}</b><span style="color:var(--text-2);font-size:var(--fs-cap)">${cap}</span></span></div>`;
  const img=t=>`<img alt="" src="${toolIcon(t)}" style="width:40px;height:40px;flex:none">`;
  const gl=n=>`<span style="width:40px;height:40px;display:grid;place-items:center;flex:none;color:var(--accent)">${G(n,'glyph glyph--lg')}</span>`;
  const body=`<div class="tile-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">
    ${card(img('miner'),'Drill','Sits on ore')}${card(img('smelter'),'Smelter','Ore → plate, wire, glass')}${card(img('assembler'),'Assembler','Parts → better parts')}
    ${card(img('belt'),'Belt','Drag to draw a line')}${card(img('splitter'),'Splitter','Share & filter items')}${card(img('tunnel'),'Tunnel','Under anything, 4 tiles')}
    ${card(img('storage'),'Storage','Holds overflow')}${card(img('lab'),'Lab','Turns data packs into research')}${card(gl('pick'),'Dig','Hold bare ore to mine it')}${card(`<img alt="" src="${ICON.plate}" style="width:40px;height:40px;flex:none">`,'Stockpile','Deliveries pay for buildings')}${card(gl('pointer'),'Tap a building','Change, rotate, remove')}${card(gl('move'),'Hold & drag','Move a building')}${card(gl('undo'),'Undo','Always one tap away')}
    ${S&&camOn()?card(gl('move'),'Two fingers','Pan and zoom'):''}${card(`<span style="width:40px;height:40px;display:grid;place-items:center;flex:none"><span style="width:14px;height:14px;border-radius:50%;background:var(--bad)"></span></span>`,'Red dot','Output jammed')}
  </div>`;
  UI.sheet({title:'How to play',size:'full',body,onClose:back});
}
function startLongHaul(){
  const data=lhLoad();
  startGame(()=>newLongHaul(data),true);
  if(!data){
    const row=(g,t,c)=>`<div class="row" style="cursor:default">${G(g)}<span class="row__label">${t}<small>${c}</small></span></div>`;
    const foot=UI.h(`<button class="btn btn--primary btn--block">${G('play')}<span>Open station</span></button>`);
    const sh=UI.sheet({title:'Kessa Station',sub:'Long Haul',dismissable:false,body:`<div class="quote">${G('flag')}<span>Head office hands you the station. Make it pay.</span></div><div class="rows">
      ${row('pick','Start from nothing','Hold ore to dig')}${row('grid','Build with resources','Deliveries fill the stockpile')}${row('flask','Research in labs','Craft data packs to unlock')}${row('plot','Claim land','More ore further out')}${row('station','Saves here','Runs 20 min while away')}</div>`,foot});
    foot.onclick=()=>{sh.close(true);S.paused=false;lhSave();updateUI();UI.sound('confirm');};
    return;
  }
  const away=Math.min(1200,Math.max(0,(Date.now()-data.saved)/1000));
  if(away>30){
    const p0=S.stock.plate||0,sh0=Object.values(S.shipped).reduce((a,b)=>a+b,0);
    for(let t=0;t<away;t+=.1)step(.1);
    const shipped=Object.values(S.shipped).reduce((a,b)=>a+b,0)-sh0;S.floats=[];
    UI.modal({icon:'station',title:'Welcome back',sub:`${fmtT(away)} of production`,
      body:`<div class="tile-grid" style="grid-template-columns:1fr 1fr"><div class="stat-tile"><span class="k">${G('check')}Shipped</span><span class="v">${shipped}</span></div><div class="stat-tile is-hit"><span class="k">${itemImg('plate').replace('<img','<img style="width:14px;height:14px"')}Plates</span><span class="v">+${fmtMoney(Math.max(0,(S.stock.plate||0)-p0))}</span></div></div>`,
      actions:[{label:'Continue',kind:'primary',icon:'play',onClick:()=>{S.paused=false;lhSave();updateUI();}}]});
  }else{S.paused=false;updateUI();}
}

// ---------- chrome wiring ----------
$('bPause').onclick=togglePause;
$('bSpeed').onclick=toggleSpeed;
$('bMenu').onclick=showPauseMenu;
$('pStock').onclick=()=>{UI.sound('tick');openBook();};
$('bUndo').onclick=()=>{undo();UI.sound('tick');renderTray();};
(function(){const f=$('bRot');let st=null;
  f.addEventListener('pointerdown',e=>{if(f.disabled)return;f.setPointerCapture(e.pointerId);st={x:e.clientX,y:e.clientY,moved:false,rec:false};});
  f.addEventListener('pointermove',e=>{if(!st)return;const dx=e.clientX-st.x,dy=e.clientY-st.y;if(Math.hypot(dx,dy)<14)return;st.moved=true;
    const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3);const b=sel&&S.bs.includes(sel)&&ROTATABLE.includes(sel.type)?sel:null;
    if(b){if(b.dir!==dir){if(!st.rec){beginOp();record(b.x,b.y);endOp();st.rec=true;}b.dir=dir;b.born=NOW();relink();UI.sound('tick');}}
    else if(gdir!==dir){gdir=dir;UI.sound('tick');}renderTray();});
  const up=()=>{if(!st)return;const moved=st.moved;st=null;if(!moved)rotateAction();};
  f.addEventListener('pointerup',up);f.addEventListener('pointercancel',()=>{st=null;});})();

// ---------- account save (artifact db: data/users/<id>/save, private to each player) ----------
// Local storage stays as the fast cache; the account copy follows the player across devices.
const Cloud={doc:null,ready:false,timer:0,busy:false,again:false,grantApplied:null};
function readLocal(k){try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}}
function mergeCamp(a,b){const out={};for(const k of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){const x=(a||{})[k],y=(b||{})[k];
  if(!x||!y){out[k]=x||y;continue;}const mn=(p,q)=>p==null?q:q==null?p:Math.min(p,q);out[k]={t:mn(x.t,y.t),c:mn(x.c,y.c)};if(out[k].t==null&&out[k].c==null)out[k].restored=true;}return out;}
function cloudPayload(){return {camp:readLocal('throughput-camp')||{},best:bestShift(),lh:readLocal('throughput-lh'),run:readLocal('throughput-run'),grantApplied:Cloud.grantApplied,updated:Date.now()};}
function cloudPush(){if(!Cloud.ready)return;clearTimeout(Cloud.timer);Cloud.timer=setTimeout(cloudWrite,1200);}
async function cloudWrite(){
  if(Cloud.busy){Cloud.again=true;return;}Cloud.busy=true;
  try{
    // merge with the account copy first, so another device's progress (or a restore) is never overwritten
    const pay=cloudPayload();
    try{const snap=await withTimeout(Cloud.doc.get(),8000);if(snap.exists){const r=snap.data();
      pay.camp=mergeCamp(pay.camp,r.camp||{});pay.best=Math.max(pay.best,+r.best||0);
      if(r.lh&&(!pay.lh||(r.lh.saved||0)>(pay.lh.saved||0)))pay.lh=r.lh;
      if(r.run&&pay.run&&(r.run.saved||0)>(pay.run.saved||0))pay.run=r.run;
      if(!pay.grantApplied&&r.grantApplied)pay.grantApplied=Cloud.grantApplied=r.grantApplied;
      try{localStorage.setItem('throughput-camp',JSON.stringify(pay.camp));}catch(e){}}}catch(e){}
    await Cloud.doc.set(pay);
  }catch(e){if(e&&e.code==='unavailable')setTimeout(cloudPush,2500);}
  Cloud.busy=false;if(Cloud.again){Cloud.again=false;cloudPush();}
}
const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej({code:'timeout'}),ms))]);
async function cloudInit(){
  if(!window.claude||!window.claude.use)return;
  try{
    const [db,user]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);
    if(!db||!user)return;
    const uid=await user.id();if(!uid)return;
    Cloud.doc=db.doc('data/users/'+uid+'/save');
    const snap=await withTimeout(Cloud.doc.get(),10000);
    const remote=snap.exists?snap.data():{};
    Cloud.grantApplied=remote.grantApplied||null;
    let camp=mergeCamp(readLocal('throughput-camp')||{},remote.camp||{});
    // one-time progress restore the owner was given (grants/campaign: {id, clearedThrough})
    try{const g=await withTimeout(db.doc('grants/campaign').get(),8000);
      if(g.exists&&await user.isOwner()){const gd=g.data();if(gd.id&&gd.id!==Cloud.grantApplied){
        for(let i=0;i<Math.min(+gd.clearedThrough||0,LEVELS.length);i++)if(!camp[i])camp[i]={restored:true,v:REC_V};
        Cloud.grantApplied=gd.id;}}}catch(e){}
    try{localStorage.setItem('throughput-camp',JSON.stringify(camp));}catch(e){}
    const best=Math.max(bestShift(),+remote.best||0);try{localStorage.setItem('throughput-best',best);}catch(e){}
    const llh=readLocal('throughput-lh'),rlh=remote.lh;
    if(rlh&&(!llh||(rlh.saved||0)>(llh.saved||0))){try{localStorage.setItem('throughput-lh',JSON.stringify(rlh));}catch(e){}}
    const lrun=readLocal('throughput-run'),rrun=remote.run;
    if(rrun&&(!lrun||(rrun.saved||0)>(lrun.saved||0))){try{localStorage.setItem('throughput-run',JSON.stringify(rrun));}catch(e){}
      if(!S.started&&screenEl&&screenEl.querySelector('#mCamp')){Cloud.ready=true;bootRun(rrun);await cloudWrite();return;}}
    Cloud.ready=true;await cloudWrite();
    if(screenEl&&screenEl.querySelector('#mCamp'))showMenu();
    else if(screenEl&&screenEl.querySelector('.omap'))showLevels();
  }catch(e){}
}
cloudInit();

// ---------- current run: saved so an update, reload or app switch drops you back in ----------
function serializeRun(){
  if(!S||!S.started||S.over)return null;
  if(S.mode==='lh')return {v:1,mode:'lh',saved:Date.now()};
  const r={v:1,e:3,mode:S.mode,saved:Date.now(),stock:S.stock,resActive:S.resActive,time:S.time,speed:S.speed,orders:S.orders,cam:{x:cam.x,y:cam.y,z:cam.z},
    bs:S.bs.map(b=>[b.type,b.x,b.y,b.dir,b.recipe||(b.filters&&b.filters.some(Boolean)?b.filters:0)])};
  if(S.mode==='camp'){r.level=S.level;r.land=S.land;}
  else Object.assign(r,{seed:S.seed,W,H,strikes:S.strikes,completed:S.completed,earned:S.earned,nextOrder:S.nextOrder,oid:S.oid,introduced:[...S.introduced],upg:S.upg});
  return r;
}
function saveRun(){const r=serializeRun();if(!r)return;try{localStorage.setItem('throughput-run',JSON.stringify(r));}catch(e){}}
function clearRun(){try{localStorage.removeItem('throughput-run');}catch(e){}cloudPush();}
function restoreRun(r){
  if(!r||r.v!==1)return false;
  if(r.mode==='lh'){startLongHaul();return true;}
  if(r.mode==='camp'&&!LEVELS[r.level])return false;
  startGame(()=>r.mode==='camp'?newLevel(r.level,r.land):newShift({seed:r.seed,W:r.W,H:r.H}),true);
  S.stock=r.e===3&&r.stock?r.stock:{};S.resActive=r.resActive||null;S.time=r.time;S.orders=(r.orders||S.orders).map(o=>typeof o.reward==='number'?Object.assign(o,{reward:{plate:Math.round(o.reward/5),wire:Math.round(o.reward/7)}}):o);
  if(r.mode==='shift'){S.strikes=r.strikes;S.completed=r.completed;S.earned=r.earned;S.nextOrder=r.nextOrder;S.oid=r.oid;S.introduced=new Set(r.introduced||[]);S.upg=r.upg||S.upg;}
  for(const [type,x,y,dir,extra] of r.bs||[]){const c=cell(x,y);if(!c||c.b||!(type in COST)||c.t==='rock'||(type==='miner'&&!ORE[c.t]))continue;
    const b=makeBuilding(type,x,y,dir);if(type==='assembler'&&RECIPES[extra])b.recipe=extra;
    if(type==='splitter'&&Array.isArray(extra))extra.forEach((f,k)=>{if(ITEMS[f])b.filters[k]=f;});c.b=b;S.bs.push(b);}
  relink();S.paused=true;trayKey='';renderTray();updateUI();
  notify('play','Back where you left off','info');
  return true;
}
function bootRun(run){try{return restoreRun(run);}catch(e){console.error(e);return false;}}
// the viewer can hand state across an update; fall back to the saved copy
try{const hot=window.claude&&window.claude.hot;if(hot&&typeof hot.snapshot==='function')hot.snapshot(()=>({run:serializeRun()}));}catch(e){}

// ---------- loop ----------
let last=performance.now(),uiT=0,saveT=0;
document.addEventListener('visibilitychange',()=>{if(document.hidden){lhSave();saveRun();cloudPush();}});
window.addEventListener('pagehide',saveRun);
window.addEventListener('pagehide',lhSave);
let runT=0;
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(S&&!screenEl)handStep(dt);
  if(S&&!S.paused&&!S.over)for(let i=0;i<S.speed;i++){step(dt);if(S.over)break;}
  if(S&&!screenEl)try{render();if(sel)anchorCtx();}catch(err){console.error(err);}
  uiT+=dt;if(uiT>.2){uiT=0;updateUI();ambientTick();}
  if(S&&S.mode==='lh'){saveT+=dt;if(saveT>10){saveT=0;lhSave();}}
  runT+=dt;if(runT>3){runT=0;saveRun();}
  requestAnimationFrame(frame);
}
newShift();
{const hd=window.claude&&window.claude.hot&&window.claude.hot.data;const run=(hd&&hd.run)||readLocal('throughput-run');
 if(!(run&&bootRun(run)))showMenu();}
window.__T={get S(){return S},RECIPES,beltCurve,handStep,get drag(){return drag},set drag(v){drag=v},newShift,newLongHaul,lhSave,lhLoad,startLongHaul,buyResearch,startUpgrade,deliver,canAfford,missing,BCOST,claimPlot,cam,place,step,remove,undo,relink,newLevel,LEVELS,
  setRecipe:r=>recipe=r,setFilter:f=>splitTpl=f,setTool,showLevels,showBrief,levelWin,levelFail,gameOver,showPauseMenu,showHelp,openBook,openGoals,openSplitEditor,openRecipePicker,showMenu,startGame,selectAt:(x,y)=>selectAt({x,y}),
  get sel(){return sel}};
requestAnimationFrame(frame);

})();
