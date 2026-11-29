/* Throughput — game logic and screens. UI is composed from design/ui.js; see .claude/skills/throughput-design. */
(()=>{
'use strict';
let W=24,H=15;const T=40; // map size in tiles (set per mode), tile size in canvas px
// ---------- items, recipes, buildings, rates ----------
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
  titanOre:{name:'Titanium Ore',color:'#5cc8b4',shape:'rock',value:2},   // Cinder: the fourth world's new resource
  titan:{name:'Titanium',color:'#a9e6da',shape:'square',value:6},
  hull:{name:'Hull Plate',color:'#7fa7a0',shape:'hex',value:40},
  thruster:{name:'Thruster',color:'#ff8a3d',shape:'hex2',value:60},
  probe:{name:'Probe',color:'#e8e2cf',shape:'star',value:200},
  pack1:{name:'Basic Data',color:'#d4644e',shape:'pack',value:6},
  pack2:{name:'Logic Data',color:'#52a86a',shape:'pack',value:30},
  pack3:{name:'Optic Data',color:'#5a8fc4',shape:'pack',value:90},
  pack4:{name:'Orbital Data',color:'#c79a4a',shape:'pack',value:260},
};
// Rates are chosen so ratios are whole numbers: drill 30/min, plate & wire smelter 60/min (= 2 drills), glass smelter 30/min (= 1 drill).
const SMELT={ironOre:{out:'plate',time:1.0},copperOre:{out:'wire',time:1.0},quartz:{out:'glass',time:2.0},titanOre:{out:'titan',time:2.0}};
const SMELT_OF={plate:'ironOre',wire:'copperOre',glass:'quartz',titan:'titanOre'};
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
  // Cinder (world 4): titanium. Hull 15/min, thruster 15/min, probe 7.5/min; Orbital Data builds on Optic Data
  hull:{in:{titan:2,frame:1},time:4},
  thruster:{in:{motor:1,titan:1},time:4},
  probe:{in:{thruster:1,hull:1,optic:1},time:8},
  pack4:{in:{pack3:1,hull:1,thruster:1},time:8},
};
const PACKS=['pack1','pack2','pack3','pack4'];
const CINDER_TECH=['titan','hull','thruster','probe','pack4']; // campaign-only: Quick Shift and Long Haul maps have no titanium
const ALL_RECIPES=Object.keys(RECIPES).filter(k=>!PACKS.includes(k)&&!CINDER_TECH.includes(k));
const ORE={iron:'ironOre',copper:'copperOre',quartz:'quartz',titan:'titanOre'};
const ORE_ITEMS=['ironOre','copperOre','quartz','titanOre'];
const KEYS={belt:'1',miner:'2',smelter:'3',assembler:'4',splitter:'5',tunnel:'6',storage:'7',depot:'8',lab:'9',delete:'X',inspect:'Q'}; // keyboard shortcuts
// Buildings cost items from the stockpile (refunded in full on removal). Everything delivered to the hub joins the stockpile.
const BCOST={belt:{ironOre:1},miner:{ironOre:6},smelter:{ironOre:8},assembler:{plate:10,wire:6},splitter:{plate:4},tunnel:{plate:4,wire:2},
  storage:{plate:10},depot:{plate:10,gear:5},lab:{plate:12,wire:8}};
const costN=t=>Object.values(BCOST[t]||{}).reduce((a,b)=>a+b,0);
const canAfford=c=>Object.entries(c).every(([k,n])=>(S.stock[k]||0)>=n);
const missing=c=>{const e=Object.entries(c).find(([k,n])=>(S.stock[k]||0)<n);return e&&[e[0],e[1]-(S.stock[e[0]]||0)];};
function payC(c,m){for(const k in c)S.stock[k]=(S.stock[k]||0)-c[k]*(m||1);}
function gainC(c,m){for(const k in c)S.stock[k]=(S.stock[k]||0)+c[k]*(m||1);}
const LAB_TIME=1.5,LAB_CAP=40;
const STORE_CAP=60;
let CARRY=0,STEP_TOL=0;
const TUNNEL_RANGE=4, BGAP=.5; // belts hold items half a tile apart (2 per tile)
const TIERS=[[0,['plate','wire']],[2,['glass']],[3,['gear','circuit']],[5,['frame']],[6,['lens']],[8,['motor','battery']],[11,['optic']],[13,['drone']],[15,['robot']]];
const OBASE={plate:[12,3.2],wire:[12,3.2],glass:[10,4.5],gear:[8,6],circuit:[8,7],frame:[8,7],lens:[6,9],battery:[6,9],motor:[5,14],optic:[5,15],drone:[3,24],robot:[3,28]};
const MINER_TIME=2, MAX_ORDERS=3, HAND_T=.5; // hand mining: one ore every HAND_T seconds while held
const UPG=[
  {id:'belt',name:'Belt speed',rate:lv=>`${f1(60*2*(1+.25*lv)/BGAP)} items/min a belt`},
  {id:'miner',name:'Drill speed',rate:lv=>`${f1(60/MINER_TIME*(1+.25*lv))} ore/min a drill`},
  {id:'machine',name:'Machine speed',rate:lv=>`${f1(100*(1+.25*lv))}% machine pace`},
];
function upgCostAt(lv){const c={pack1:8*(lv+1)};if(lv>=2)c.pack2=4*(lv-1);if(lv>=4)c.pack3=3*(lv-3);return c;}
const NEW_PIECE={ // the (i) behind a briefing's "New" card; tools fall back to TOOL_INFO
  lens:'<b>2 glass + wire</b>. Glass smelts at half speed.',
  optic:'<b>Lens + circuit</b>.',
  battery:'<b>Wire + glass</b>.',
  robot:'<b>Motor + optic + frame</b>. Feed three sides.',
  drone:'<b>Motor + battery + frame</b>. Three belts in.',
  pack2:'<b>Basic Data + circuit</b>. Second-tier research.',
  pack3:'<b>Logic + lens + motor</b>. Top-tier research.',
  filter:'Tap a splitter and set each side: <b>Only</b> some items, <b>All but</b> some, or <b>Off</b>. The rest share the <b>Any</b> sides.',
  titan:'<b>Titanium ore</b> smelts at half speed: one drill per smelter.',
  hull:'<b>2 titanium + frame</b>. 15 a minute.',
  thruster:'<b>Motor + titanium</b>. 15 a minute.',
  probe:'<b>Thruster + hull + optic</b>. Three belts in.',
  pack4:'<b>Optic Data + hull + thruster</b>. The last research tier.',
}

// ---------- long haul ----------
const LH={W:42,H:42,P:6};
// Research tree: choose a project, then feed research packs into Labs to complete it.
const RESEARCH=[
  {id:'splitter',name:'Splitters',desc:'Share and filter belts',cost:{pack1:10},req:[],tier:0,col:0},
  {id:'quartz',name:'Quartz smelting',desc:'Smelts quartz into glass.',cost:{pack1:10},req:[],tier:0,col:1},
  {id:'circuit',name:'Circuits',desc:'Plate + 2 wire. Opens Logic Data: Basic + circuit.',cost:{pack1:15},req:[],tier:0,col:2},
  {id:'tunnel',name:'Tunnels',desc:'Pass under anything',cost:{pack1:20},req:['splitter'],tier:1,col:0},
  {id:'lens',name:'Lenses & batteries',desc:'Lens: 2 glass + wire. Battery: wire + glass.',cost:{pack1:20,pack2:10},req:['quartz','circuit'],tier:1,col:1},
  {id:'motor',name:'Motors',desc:'Gear + circuit',cost:{pack1:20,pack2:10},req:['circuit'],tier:1,col:2},
  {id:'storage',name:'Storage bins',desc:'Buffer 60 items',cost:{pack1:25},req:['tunnel'],tier:2,col:0},
  {id:'optic',name:'Optic arrays',desc:'Lens + circuit. Opens Optic Data: Logic + lens + motor.',cost:{pack2:20,pack3:5},req:['lens','motor'],tier:2,col:1.5},
  {id:'depot',name:'Depots',desc:'Deliver from anywhere',cost:{pack1:40},req:['storage'],tier:3,col:0},
  {id:'robot',name:'Robots & drones',desc:'Robot: motor + optic + frame. Drone: motor + battery + frame.',cost:{pack2:30,pack3:20},req:['optic'],tier:3,col:1.5},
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
const fmtN=v=>v>=10000?(v/1000).toFixed(v>=100000?0:1)+'k':String(Math.floor(v));

// ---------- campaign: three worlds, each a chapter with its own size, look and tech tier ----------
// Maps are written in portrait coordinates and turned sideways on landscape screens.
const KT=['belt','miner','smelter','assembler','splitter','tunnel','storage'];           // Kessa IV tools
const KR=['gear','circuit','frame','lens'];                                               // Kessa IV recipes
const VR=KR.concat(['motor','battery','optic','pack1','pack2']);                          // + Vara
const HR=VR.concat(['drone','robot','pack3']);                                            // + Halcyon
const CR=HR.concat(['hull','thruster','probe','pack4']);                                    // + Cinder
const THEMES={
  desert:{g1:'#241a18',g2:'#281d1a',grid:'#33241f',rock:'#5a3b32',edge:'#80564a'},
  frost:{g1:'#18222c',g2:'#1b2631',grid:'#223140',rock:'#5d7385',edge:'#8aa3b6'},
  cinder:{g1:'#1b1615',g2:'#1e1817',grid:'#2b211e',rock:'#2b2221',edge:'#c4592e'}, // basalt with lava-lit edges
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
  return Object.assign({world,name,brief,w,h,hub:[hx,hy],big:world>0,theme:W0.theme,tools:W0.tools,recipes:W0.recipes,quota,
    patches:starter.concat(m.patches),ridges:m.ridges||[],rocks:m.rocks||0},newp?{newp}:{});
}
const WORLD_DEF=[
  // pts: outpost nodes on the world map (360×600, first at the bottom)
  {name:'Kessa IV',w:11,h:16,theme:null,pts:[[76,520],[236,478],[292,392],[152,344],[62,262],[192,214],[296,138],[166,62]],tools:KT,recipes:KR,seed:4242,tag:'Plates to lenses',tech:['plate','wire','glass','gear','circuit','frame','lens'],newTools:['splitter','tunnel','storage']},
  {name:'Vara',w:13,h:19,theme:THEMES.desert,pts:[[284,530],[120,488],[64,398],[206,356],[300,272],[168,206],[60,132],[190,58]],tools:KT.concat(['depot']),recipes:VR,seed:9191,tag:'Motors, batteries, optics',tech:['motor','battery','optic','pack1','pack2'],newTools:['depot']},
  {name:'Halcyon',w:16,h:24,theme:THEMES.frost,pts:[[180,540],[66,470],[160,404],[296,350],[214,270],[84,214],[150,128],[262,64]],tools:KT.concat(['depot']),recipes:HR,seed:3131,tag:'Drones and robots',tech:['drone','robot','pack3'],newTools:[]},
  {name:'Cinder',w:18,h:27,theme:THEMES.cinder,pts:[[300,540],[160,500],[60,420],[180,360],[300,290],[200,210],[70,140],[220,60]],tools:KT.concat(['depot']),recipes:CR,seed:7171,tag:'Titanium, hulls, probes',tech:['titan','hull','thruster','probe','pack4'],newTools:[]},
];
const LEVELS=[
  // ---- Kessa IV · the basics: plates to circuits, frames and lenses ----
  Object.assign(outpost(0,'First Light',"Survey says there's one iron seam by the hub. Get the lights on.",{patches:[['iron',2,2,5],['iron',8,13,4],['copper',9,3,3]],rocks:7},11,16,{plate:20},'miner'),{tools:['belt','miner','smelter'],recipes:[]}),
  Object.assign(outpost(0,'Copper Run',"Head office wants wire as well as plate, so run two lines.",{patches:[['iron',2,3,5],['copper',8,3,5],['copper',2,13,4],['iron',8,13,4]],rocks:9},11,16,{plate:25,wire:25}),{tools:['belt','miner','smelter'],recipes:[]}),
  Object.assign(outpost(0,'Gear Works',"Foreman: every gear eats two plates. Size the smelters to match.",{patches:[['iron',1,2,6],['iron',9,13,5],['copper',9,2,4],['quartz',1,14,3]],rocks:9},11,16,{gear:16},'assembler'),{tools:['belt','miner','smelter','assembler','splitter'],recipes:['gear']}),
  Object.assign(outpost(0,'Under the Ridge',"Two rock ridges cut the site. A tunnel spans up to four tiles.",{patches:[['iron',2,1,5],['copper',8,1,5],['copper',2,14,4],['iron',8,14,4],['iron',1,6,3],['copper',9,9,3]],rocks:3,ridges:[[0,4,10,4],[0,12,10,12]]},11,16,{circuit:12},'tunnel'),{tools:['belt','miner','smelter','assembler','splitter','tunnel'],recipes:['gear','circuit']}),
  Object.assign(outpost(0,'Glassworks',"Quartz smelts at half speed, and each lens wants two glass.",{patches:[['quartz',2,13,5],['copper',9,13,4],['iron',1,2,5],['quartz',9,2,4]],rocks:10},11,16,{glass:16,lens:8},'lens'),{tools:['belt','miner','smelter','assembler','splitter','tunnel'],recipes:['gear','circuit','lens']}),
  outpost(0,'Sorting Line',"There's one narrow pass through the rock. Mix the belts, then sort with filters.",{hub:[4,11],patches:[['iron',2,1,6],['copper',8,1,6]],rocks:0,ridges:[[0,3,4,7],[6,3,10,7]]},11,16,{circuit:16,gear:12},'filter'),
  outpost(0,'Framework',"Frames take plate and a gear at the same time. Keep both coming.",{patches:[['iron',1,2,6],['copper',9,2,5],['quartz',1,13,5],['copper',9,13,5],['iron',5,15,3]],rocks:10},11,16,{frame:16,lens:10},'storage'),
  outpost(0,'Kessa Prime',"Last order from Kessa: circuits, frames and lenses, all together.",{patches:[['iron',1,1,6],['iron',9,14,5],['copper',9,1,6],['copper',1,14,5],['quartz',1,7,4],['quartz',9,8,4]],rocks:8},11,16,{circuit:20,frame:16,lens:16}),
  // ---- Vara · machines: motors, batteries, optics and the first research data (13×19, pan + zoom) ----
  outpost(1,'Far Field',"Radio from Vara: ore only at the edges. A depot saves the long haul.",{patches:[['iron',1,0,6],['copper',9,0,5],['iron',9,15,6],['copper',1,15,4]],rocks:16},11,16,{motor:16,frame:16,circuit:12},'depot'),
  outpost(1,'Logic Grid',"The labs want Logic Data. Basic Data has to go in first.",{patches:[['iron',1,2,6],['copper',9,2,5],['iron',9,13,5],['copper',1,13,5]],rocks:10},11,16,{pack2:16,motor:10,frame:10},'pack2'),
  outpost(1,'Cold Glass',"Two thin quartz seams, far apart. Glass will hold you up.",{patches:[['quartz',0,0,3],['quartz',10,15,3],['copper',9,1,5],['iron',1,14,5],['copper',1,8,3]],rocks:12},11,16,{optic:14,motor:10,frame:12},'optic'),
  outpost(1,'The Canyon',"Canyon walls on both sides. Tunnel out to reach the glass.",{patches:[['quartz',1,1,5],['copper',9,1,5],['iron',5,1,3],['iron',1,14,5],['copper',9,14,4],['quartz',5,14,3]],rocks:4,ridges:[[0,3,10,4],[0,11,10,12]]},11,16,{battery:24,motor:16,optic:10,frame:12},'battery'),
  outpost(1,'Thin Seams',"Every seam here runs thin. Spread the drills out.",{patches:[['iron',1,1,3],['iron',9,14,3],['iron',1,12,3],['copper',9,1,3],['copper',5,15,3],['copper',8,4,3],['quartz',1,5,3],['quartz',9,10,3]],rocks:14},11,16,{optic:18,battery:18,motor:14,frame:12}),
  outpost(1,'Data Spine',"Foreman: Logic Data and motors both eat circuits. Build plenty.",{patches:[['iron',1,1,6],['copper',9,1,6],['quartz',1,14,5],['iron',9,14,5],['copper',5,15,3]],rocks:8},11,16,{pack2:24,motor:16,optic:12,frame:12}),
  outpost(1,'Split World',"A wall splits the copper from the quartz. You'll cross it twice.",{patches:[['iron',1,1,5],['quartz',1,14,5],['quartz',2,5,3],['copper',9,1,6],['copper',9,14,5],['iron',9,11,3]],rocks:6,ridges:[[5,0,5,5],[5,11,5,15]]},11,16,{battery:30,optic:24,motor:20,frame:14}),
  outpost(1,'Vara Core',"All of Vara's output, through narrow gates. Plan the crossings first.",{patches:[['iron',1,1,5],['copper',9,1,5],['quartz',5,1,3],['iron',9,14,5],['copper',1,14,5],['quartz',5,14,3]],rocks:8,ridges:[[0,4,3,4],[7,4,10,4],[0,11,3,11],[7,11,10,11]]},11,16,{pack2:40,optic:30,motor:30,battery:30,frame:16}),
  // ---- Halcyon · automation: drones, robots, top research (16×24) ----
  outpost(2,'Frost Shelf',"Ice floes everywhere. The first drones come off this line.",{rocks:26,patches:[['iron',1,1,7],['copper',11,1,6],['iron',11,17,7],['copper',1,17,6],['quartz',6,0,4]]},13,19,{drone:14,optic:24,pack2:24,battery:20},'drone'),
  outpost(2,'Glass Crater',"The crater rim runs all the way round, and the quartz is outside it.",{rocks:6,ridges:ring(6.5,10.5,5.3,[0,Math.PI]),patches:[['quartz',0,0,7],['quartz',12,19,7],['copper',12,0,5],['iron',0,19,6],['iron',6,1,4]]},13,20,{robot:12,drone:10,battery:30,motor:20},'robot'),
  outpost(2,'Redwater',"A river of rock cuts the site. Tunnel to the far bank.",{rocks:8,ridges:[[0,14,4,15],[5,15,9,16],[10,14,13,15]],patches:[['iron',1,1,6],['copper',12,1,6],['quartz',1,19,6],['iron',12,19,6],['copper',6,19,4]]},14,21,{pack3:12,drone:10,optic:20},'pack3'),
  outpost(2,'Archipelago',"Rock islands all over. Weave the belts between them.",{rocks:34,ridges:[[2,5,3,6],[9,4,10,5],[1,14,2,15],[11,15,12,16],[5,17,6,18],[7,2,8,3]],patches:[['iron',0,0,6],['copper',13,0,6],['quartz',0,21,6],['iron',13,21,6],['copper',6,21,4]]},14,22,{drone:20,robot:10,motor:30,frame:24}),
  outpost(2,'Fault Lines',"Survey: four fault lines, one gap in each.",{rocks:8,ridges:[[0,4,11,4],[13,4,14,4],[0,7,1,7],[3,7,14,7],[0,15,11,15],[13,15,14,15],[0,18,1,18],[3,18,14,18]],patches:[['iron',1,1,6],['copper',13,1,6],['quartz',7,5,3],['quartz',1,21,6],['iron',13,21,6],['copper',7,16,3]]},15,23,{robot:18,drone:16,pack3:8}),
  outpost(2,'Labyrinth',"Corridors everywhere. The short way is never open.",{rocks:6,ridges:[[3,0,3,18],[12,5,12,23],[4,4,10,4],[5,19,11,19]],patches:[['iron',0,0,7],['copper',15,23,7],['quartz',0,23,5],['iron',15,0,5],['copper',7,1,4],['quartz',8,22,4]]},16,24,{pack3:20,robot:16,drone:12}),
  outpost(2,'Twin Basins',"Two basins meet at the hub. Feed it from both sides.",{rocks:12,ridges:[[8,0,8,9],[8,16,8,25]],patches:[['iron',1,1,7],['quartz',1,24,7],['copper',3,6,3],['copper',15,1,7],['iron',15,24,7],['quartz',13,19,3]]},17,26,{robot:28,drone:28,pack3:12}),
  outpost(2,'Halcyon Heart',"Crater, river and faults: the whole of Halcyon at once.",{rocks:10,ridges:ring(8.5,12.5,5.2,[Math.PI/2,-Math.PI/2]).concat([[0,18,5,19],[6,19,10,20],[11,18,15,19],[0,3,12,3],[14,3,15,3]]),patches:[['iron',0,0,6],['copper',15,0,6],['quartz',0,23,6],['iron',15,23,6],['copper',7,22,4],['quartz',7,1,4]]},16,24,{robot:44,drone:44,pack3:30}),
  // ---- Cinder · titanium: hulls, thrusters, probes and Orbital Data (18×27, lava ridges are rock) ----
  outpost(3,'Ash Field',"Radio from Cinder: titanium seams to the south. It smelts at half speed.",{rocks:30,patches:[['iron',1,1,7],['copper',16,1,7],['titan',1,24,5],['titan',16,24,5],['iron',16,19,5],['copper',1,19,5],['quartz',8,0,4]]},18,27,{titan:60,robot:20,drone:20,motor:30},'titan'),
  outpost(3,'Hull Yard',"Head office wants hull plates: two titanium on a frame.",{rocks:12,ridges:[[0,6,6,6],[11,6,17,6]],patches:[['iron',1,1,8],['copper',16,1,7],['quartz',1,25,6],['titan',16,25,6],['titan',8,0,4],['iron',16,15,5],['copper',1,16,4]]},18,27,{hull:40,robot:14,drone:16,optic:30},'hull'),
  outpost(3,'Burn Test',"Foreman: thrusters are a motor and a titanium bar. Test-fire forty.",{rocks:10,ridges:[[0,5,13,5],[4,21,17,21]],patches:[['iron',1,1,7],['copper',16,1,6],['titan',16,8,6],['quartz',1,25,6],['titan',1,8,4],['iron',16,25,5],['copper',8,25,4]]},18,27,{thruster:40,hull:36,drone:24,robot:12},'thruster'),
  outpost(3,'Lava Tubes',"Two lava flows cross the whole site. Tunnel under them.",{rocks:6,ridges:[[0,6,17,7],[0,19,17,20]],patches:[['titan',1,1,7],['quartz',16,1,6],['iron',8,2,4],['titan',16,25,6],['copper',1,25,6],['iron',2,10,4],['copper',15,16,4]]},18,27,{thruster:50,robot:24,hull:40,battery:30}),
  outpost(3,'Deep Survey',"Survey wants probes: a thruster, a hull and an optic each. Every seam is thin.",{rocks:20,patches:[['iron',1,1,4],['iron',16,25,4],['iron',2,17,3],['copper',16,1,4],['copper',1,25,4],['copper',15,9,3],['quartz',8,0,4],['quartz',8,26,4],['titan',1,8,4],['titan',16,18,4]]},18,27,{probe:18,pack3:26,drone:24,thruster:30},'probe'),
  outpost(3,'Caldera',"The hub sits in an old caldera. The titanium is outside the rim.",{rocks:8,ridges:ring(9,13.5,6.6,[0,Math.PI]),patches:[['titan',0,0,7],['titan',17,26,7],['quartz',17,0,6],['iron',0,26,6],['copper',8,0,4],['iron',8,26,4]]},18,27,{probe:24,thruster:40,robot:24,hull:30}),
  outpost(3,'Orbital Lab',"The labs want Orbital Data: Optic Data with a hull and a thruster.",{rocks:8,ridges:[[4,0,4,9],[13,17,13,26],[5,17,12,17],[5,9,12,9]],patches:[['iron',0,0,7],['copper',17,26,7],['titan',0,26,6],['titan',17,0,6],['quartz',8,1,5],['quartz',8,25,4],['copper',1,13,3],['iron',16,13,3]]},18,27,{pack4:18,probe:20,hull:40,robot:20},'pack4'),
  outpost(3,'Cinder Gate',"Last gate before the launch site. Everything Cinder makes, all at once.",{rocks:10,ridges:ring(9,13.5,6.6,[Math.PI/2,-Math.PI/2]).concat([[0,3,13,3],[15,3,17,3],[0,23,2,23],[4,23,17,23]]),patches:[['iron',0,0,6],['copper',17,0,6],['titan',0,26,6],['titan',17,26,6],['quartz',8,1,4],['quartz',8,25,4],['iron',1,16,3],['copper',16,10,3]]},18,27,{pack4:24,probe:30,robot:30,drone:30}),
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
for(const L of LEVELS)L.par=parFor(L);
const WORLDS=WORLD_DEF.map((w,k)=>Object.assign({},w,{from:LEVELS.findIndex(L=>L.world===k),to:LEVELS.length-[...LEVELS].reverse().findIndex(L=>L.world===k)}));
const worldOf=i=>WORLDS.findIndex(w=>i>=w.from&&i<w.to);
function loadCamp(){try{const d=JSON.parse(localStorage.getItem('throughput-camp'))||{};for(const k in d)if(d[k]&&d[k].v!==REC_V)d[k]={restored:true};return d;}catch(e){return {};}}
function saveCamp(d){try{localStorage.setItem('throughput-camp',JSON.stringify(d));}catch(e){}cloudPush();}
function starsFor(i,rec){const L=LEVELS[i];rec=rec||loadCamp()[i];if(!rec)return 0;return 1+(rec.t!=null&&rec.t<=L.par.time?1:0)+(rec.c!=null&&rec.c<=L.par.cost?1:0);}
function unlocked(i){return i===0||!!loadCamp()[i-1];}


// ---------- palette (from design tokens) ----------
const PAL={};
(function readPal(){const cs=getComputedStyle(document.documentElement);
  for(const k of ['world-void','world-ground','world-ground-2','world-grid','world-rock','world-rock-edge','ore-iron','ore-copper','ore-quartz','ore-titan','belt','belt-rail','belt-chev',
    'm-drill','m-drill-edge','m-smelt','m-smelt-edge','m-asm','m-asm-edge','m-split','m-split-edge','m-store','m-store-edge','m-tunnel','hub','fog',
    'accent','accent-2','brass','good','bad','warn','filter','info','text-1','text-2','text-3','surface-1','surface-3','line-2'])PAL[k]=cs.getPropertyValue('--'+k).trim();})();
const FONT_DISPLAY='"Barlow Semi Condensed",sans-serif',FONT_UI='Barlow,sans-serif',FONT_SIGN='"Saira Stencil One",sans-serif'; // SIGN: painted stencils on the map

// ---------- item categories + icons ----------
// shape = category, fill = item color, one dark interior detail (see design skill §6)
const CATS=[
  {id:'ore',name:'Ores',color:'var(--cat-ore)',shape:'round',items:['ironOre','copperOre','quartz','titanOre']},
  {id:'smelt',name:'Smelted',color:'var(--cat-smelt)',shape:'square',items:['plate','wire','glass','titan']},
  {id:'part',name:'Parts',color:'var(--cat-part)',shape:'hex',items:['gear','circuit','frame','lens','battery','hull']},
  {id:'adv',name:'Advanced',color:'var(--cat-adv)',shape:'diamond',items:['motor','optic','drone','robot','thruster','probe']},
  {id:'res',name:'Research',color:'var(--info)',shape:'round',items:['pack1','pack2','pack3','pack4']},
];
const CAT_OF={};for(const c of CATS)for(const i of c.items)CAT_OF[i]=c.id;
function drawItem(c,t,x,y,r){
  const it=ITEMS[t];if(!it)return;
  const cat=CAT_OF[t],ink='rgba(10,14,18,.78)';
  c.save();c.translate(x,y);c.lineJoin='round';c.lineCap='round';
  const path=pts=>{c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(a*r,b*r):c.moveTo(a*r,b*r));c.closePath();};
  const body=()=>{c.fillStyle=it.color;c.fill();c.lineWidth=Math.max(1,r*.14);c.strokeStyle='rgba(0,0,0,.55)';c.stroke();};
  const shine=()=>{c.save();c.clip();c.fillStyle='rgba(255,255,255,.28)';c.beginPath();c.ellipse(-r*.35,-r*.55,r*.75,r*.38,-.5,0,7);c.fill();c.restore();};
  if(cat==='res'){ // sealed data canister: cap, body, a band with one notch per tier
    rr(c,-.62*r,-.72*r,1.24*r,1.62*r,.22*r);c.fillStyle=it.color;c.fill();c.lineWidth=Math.max(1,r*.14);c.strokeStyle='rgba(0,0,0,.55)';c.stroke();
    c.fillStyle='#2b302e';rr(c,-.42*r,-.98*r,.84*r,.34*r,.08*r);c.fill();
    c.fillStyle='rgba(255,255,255,.3)';c.fillRect(-.44*r,-.55*r,.16*r,1.2*r);
    const tier=+t.slice(4);c.fillStyle=ink;c.fillRect(-.62*r,.12*r,1.24*r,.34*r);c.fillStyle=it.color;
    for(let k=0;k<tier;k++)c.fillRect((k-(tier-1)/2)*r*.34-.08*r,.18*r,.16*r,.22*r);
  }else if(cat==='ore'){
    path([[-.82,-.18],[-.42,-.82],[.3,-.78],[.86,-.12],[.62,.72],[-.18,.86],[-.86,.42]]);body();
    c.save();path([[-.82,-.18],[-.42,-.82],[.3,-.78],[.86,-.12],[.62,.72],[-.18,.86],[-.86,.42]]);shine();
    if(t==='titanOre'){c.strokeStyle=ink;c.lineWidth=Math.max(1,r*.12);c.beginPath();c.moveTo(-r*.35,-r*.1);c.lineTo(0,-r*.35);c.lineTo(r*.35,-r*.1);c.lineTo(r*.35,r*.3);c.lineTo(0,r*.5);c.lineTo(-r*.35,r*.3);c.closePath();c.moveTo(0,-r*.35);c.lineTo(0,r*.5);c.stroke();} // faceted crystal
    else if(t==='quartz'){c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=Math.max(1,r*.12);c.beginPath();c.moveTo(-r*.1,-r*.6);c.lineTo(r*.15,r*.1);c.lineTo(-r*.05,r*.6);c.stroke();}
    else{c.fillStyle=ink;c.beginPath();c.arc(r*.22,r*.18,r*.17,0,7);c.arc(-r*.3,r*.3,r*.11,0,7);c.fill();}
    c.restore();
  }else if(cat==='smelt'){
    path([[-.88,-.42],[.88,-.42],[.7,.55],[-.7,.55]]);
    c.save();body();c.restore();
    c.fillStyle='rgba(255,255,255,.35)';c.fillRect(-r*.66,-r*.32,r*1.32,r*.16);
    if(t==='wire'){c.strokeStyle=ink;c.lineWidth=Math.max(1,r*.13);for(const k of [-.35,0,.35]){c.beginPath();c.moveTo(k*r,-r*.12);c.lineTo(k*r,r*.42);c.stroke();}}
    else if(t==='titan'){c.strokeStyle=ink;c.lineWidth=Math.max(1,r*.11);for(const k of [-.4,-.1,.2]){c.beginPath();c.moveTo(k*r,r*.42);c.lineTo((k+.3)*r,-r*.12);c.stroke();}} // brushed bar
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
    else if(t==='hull'){c.strokeRect(-r*.4,-r*.3,r*.8,r*.6);for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){c.beginPath();c.arc(a*r*.26,b*r*.16,r*.07,0,7);c.fill();}} // riveted plate
    else{c.beginPath();c.ellipse(0,0,r*.24,r*.46,0,0,7);c.stroke();}
  }else{
    path([[0,-1],[.95,0],[0,1],[-.95,0]]);body();c.save();path([[0,-1],[.95,0],[0,1],[-.95,0]]);shine();c.restore();
    c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=Math.max(1,r*.13);
    if(t==='motor'){c.beginPath();c.arc(0,0,r*.36,0,7);c.stroke();for(let k=0;k<3;k++){const a=k*2.094;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*r*.36,Math.sin(a)*r*.36);c.stroke();}}
    else if(t==='optic'){c.beginPath();c.moveTo(-r*.45,0);c.quadraticCurveTo(0,-r*.42,r*.45,0);c.quadraticCurveTo(0,r*.42,-r*.45,0);c.stroke();c.beginPath();c.arc(0,0,r*.13,0,7);c.fill();}
    else if(t==='thruster'){c.beginPath();c.moveTo(-r*.18,-r*.42);c.lineTo(r*.18,-r*.42);c.lineTo(r*.34,r*.12);c.lineTo(-r*.34,r*.12);c.closePath();c.fill();c.beginPath();c.moveTo(-r*.16,r*.24);c.lineTo(0,r*.52);c.lineTo(r*.16,r*.24);c.stroke();} // nozzle and exhaust
    else if(t==='probe'){c.beginPath();c.arc(-r*.05,r*.05,r*.32,Math.PI*.9,Math.PI*1.9);c.closePath();c.fill();c.beginPath();c.moveTo(-r*.05,r*.05);c.lineTo(r*.38,-r*.38);c.stroke();c.beginPath();c.arc(r*.38,-r*.38,r*.08,0,7);c.fill();} // survey dish
    else if(t==='drone'){c.beginPath();c.moveTo(-r*.34,-r*.34);c.lineTo(r*.34,r*.34);c.moveTo(r*.34,-r*.34);c.lineTo(-r*.34,r*.34);c.stroke();for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){c.beginPath();c.arc(a*r*.34,b*r*.34,r*.13,0,7);c.fill();}}
    else{c.beginPath();c.moveTo(-r*.4,r*.4);c.lineTo(-r*.05,-r*.05);c.lineTo(r*.3,-r*.05);c.moveTo(r*.3,-r*.05);c.lineTo(r*.42,-r*.3);c.moveTo(r*.3,-r*.05);c.lineTo(r*.42,r*.2);c.stroke();c.beginPath();c.arc(-r*.05,-r*.05,r*.1,0,7);c.fill();} // robot: jointed arm with a gripper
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
// splitter side rules: null = Any, 'off' = closed, an item id = only that item, {m:'only'|'not',i:[ids]} = a list
const R_ANY={m:'any',i:[]},R_OFF={m:'off',i:[]};
const sideRule=f=>f==null?R_ANY:f==='off'?R_OFF:typeof f==='string'?{m:'only',i:[f]}:f;
const packSide=(m,i)=>m==='off'?'off':m==='any'||!i.length?null:m==='only'&&i.length===1?i[0]:{m,i:i.slice()};
const cloneSides=fl=>fl.map(f=>f&&typeof f==='object'?{m:f.m,i:f.i.slice()}:f);
const validSide=f=>f==null||f==='off'?f||null:typeof f==='string'?(ITEMS[f]?f:null):f&&(f.m==='only'||f.m==='not')&&Array.isArray(f.i)?packSide(f.m,f.i.filter(k=>ITEMS[k])):null;
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
const DPR=Math.min(2,window.devicePixelRatio||1);
const isPortrait=()=>window.innerHeight>window.innerWidth*1.1;
function baseState(){
  return {bs:[],stock:window.__richStock?{ironOre:999,plate:999,wire:999,gear:99,circuit:99}:{},strikes:0,maxStrikes:3,completed:0,earned:0,time:0,orders:[],nextOrder:40,oid:0,
     upg:{belt:0,miner:0,machine:0},introduced:new Set(),paused:true,speed:1,over:false,floats:[],shake:0,
     tools:[],recipes:ALL_RECIPES,fx:[],hubPulse:0,bad:null};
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
  S=baseState();S.mode='shift';S.seed=seed;S.grid=genShiftMap();S.tools=BUILD.filter(t=>t!=='depot').concat(['delete','inspect']);S.recipes=ALL_RECIPES.concat(PACKS.filter(k=>!CINDER_TECH.includes(k)));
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
  S.stock=data?data.stock:baseState().stock;
  S.time=data?data.time:0;
  S.msg=data?data.msg:'Head office has handed you Kessa Station. Ship 50 iron plates to get the lights back on.';
  S.tools=lhTools();S.recipes=lhRecipes();
  if(data){cam.x=data.cam.x;cam.y=data.cam.y;cam.z=data.cam.z;}else cam.z=1;
  finishSetup();
  if(!data){cam.x=HX+1.5-VW/2/cam.z;cam.y=HY+1.5-VH/2/cam.z;}
  if(data){
    loadBuildings(data.bs);
  }
  clampCam();
}
// buildings are saved as [type,x,y,dir,extra]: extra = assembler recipe or splitter filters
const saveBuildings=()=>S.bs.map(b=>[b.type,b.x,b.y,b.dir,b.recipe||(b.filters&&b.filters.some(Boolean)?b.filters:0)]);
function loadBuildings(list){
  for(const [type,x,y,dir,extra] of list){const c=cell(x,y);if(!c||c.b||!(type in BCOST)||c.t==='rock'||(type==='miner'&&!ORE[c.t]))continue;
    const b=makeBuilding(type,x,y,dir);if(type==='assembler'&&RECIPES[extra])b.recipe=extra;
    if(type==='splitter'&&Array.isArray(extra))extra.slice(0,4).forEach((f,k)=>{b.filters[k]=validSide(f);});c.b=b;S.bs.push(b);}
  relink();
}
function lhSave(){
  if(!S||S.mode!=='lh')return;
  const d={v:3,seed:S.seed,stock:S.stock,owned:[...S.owned],bought:S.bought,res:[...S.res],upg:S.upg,shipped:S.shipped,ms:S.ms,
    contracts:S.contracts,nextContract:S.nextContract,resActive:S.resActive,time:S.time,saved:Date.now(),cam:{x:cam.x,y:cam.y,z:cam.z},msg:S.msg,
    bs:saveBuildings()};
  try{localStorage.setItem('throughput-lh',JSON.stringify(d));}catch(e){}
  cloudPush();
}
function lhLoad(){try{const d=JSON.parse(localStorage.getItem('throughput-lh'));return d&&d.v>=3?d:null;}catch(e){return null;}}
function lhClear(){try{localStorage.removeItem('throughput-lh');}catch(e){}cloudPush();}
function newLevel(i,land){
  const L=LEVELS[i];if(land==null)land=!isPortrait();
  S=baseState();S.mode='camp';S.level=i;S.land=land;S.big=!!L.big;S.theme=L.theme||null;
  S.grid=genLevelMap(L,land);
  S.tools=L.tools.concat(['delete','inspect']);S.recipes=L.recipes;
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
  if(type==='splitter'||type==='tunnel'){b.item=null;b.rr=0;}
  if(type==='splitter')b.filters=Array.isArray(splitTpl)?cloneSides(splitTpl):[null,null,null,null];
  if(type==='tunnel'){b.role='in';b.partner=null;b.dist=1;}
  if(type==='storage')b.store=[];
  if(type==='lab'){b.packs={};b.timer=0;}
  if(type==='miner'){b.timer=0;b.outQ=[];b.ore=ORE[S.grid[y][x].t];}
  if(type==='smelter'){b.inQ=[];b.cur=null;b.timer=0;b.outQ=[];}
  if(type==='assembler'){b.recipe=recipe;b.inv={};b.working=false;b.timer=0;b.outQ=[];}
  return b;
}
const LIGHT=t=>t==='belt'||t==='splitter'||t==='tunnel'; // can be built over
function canPlace(x,y,type){
  if(!(type in BCOST)||type==='delete'||type==='inspect'||type==='pan'||!S.tools.includes(type))return false;
  const c=cell(x,y);if(!c||c.t==='rock'||!owns(x,y))return false;
  if(type==='miner'&&!ORE[c.t])return false;
  const e=c.b;
  if(e){if(e.type==='hub')return false;if(e.type===type)return true;if(!LIGHT(e.type))return false;}
  const need=Object.assign({},BCOST[type]);if(e)for(const k in BCOST[e.type])need[k]=(need[k]||0)-BCOST[e.type][k];
  return Object.entries(need).every(([k,n])=>n<=0||(S.stock[k]||0)>=n);
}

// ---------- undo history: one entry per gesture ----------
let hist=[],curOps=null;
const snap=b=>b&&b.type!=='hub'?{type:b.type,dir:b.dir,recipe:b.recipe,filters:b.filters&&cloneSides(b.filters)}:null;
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
  if(short){hist.push(ops);UI.toast(ICON[short[0]],`Need ${short[1]} ${ITEMS[short[0]].name} to undo`,'bad');UI.sound('bad');updateUndo();return;}
  for(const o of ops.slice().reverse()){
    const c=cell(o.x,o.y),cur=c.b,bf=o.before;if(cur&&cur.type==='hub')continue;
    if(cur&&bf&&cur.type===bf.type){cur.dir=bf.dir;
      if(bf.type==='assembler'&&cur.recipe!==bf.recipe)setRecipeOn(cur,bf.recipe);
      if(bf.type==='splitter')cur.filters=cloneSides(bf.filters);continue;}
    if(cur)remove(o.x,o.y);
    if(bf){const b=makeBuilding(bf.type,o.x,o.y,bf.dir);if(bf.type==='assembler')b.recipe=bf.recipe;if(bf.type==='splitter')b.filters=cloneSides(bf.filters);c.b=b;S.bs.push(b);payC(BCOST[bf.type]);}
  }
  relink();updateUndo();updateUI();
}

function setRecipeOn(b,r){b.recipe=r;b.inv={};b.working=false;b.timer=0;b.born=NOW();}
function place(x,y,type,dir){
  if(!canPlace(x,y,type))return false;
  record(x,y);
  const c=cell(x,y),e=c.b;
  if(e&&e.type===type){
    if(type==='assembler'){if(e.recipe!==recipe)setRecipeOn(e,recipe);}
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
    case 'splitter': if(b.item||b.filters[(md+2)%4]==='off')return false; b.item={t,p:0,ed:md}; return true;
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
    case 'splitter':return nb.filters[(md+2)%4]!=='off';
    case 'hub':case 'depot':return true;
    case 'tunnel':return nb.role==='in'&&md!==(nb.dir+2)%4;
    case 'miner':return false;
  }
  return md!==(nb.dir+2)%4;
}
function push(b,t,d){const c=cell(b.x+DX[d],b.y+DY[d]);return c?accept(c.b,t,d):false;}
function step(dt){
  S.time+=dt;
  const bsp=beltSpeed(),mm=minerMult(),am=machMult(),uk=Math.min(1,dt/8);STEP_TOL=bsp*dt;
  for(const b of S.bs){
    let busy=0;
    switch(b.type){
      case 'belt':{
        const its=b.items;
        for(let i=0;i<its.length;i++){const lim=i===0?9:its[i-1].p-BGAP;its[i].p=Math.max(its[i].p,Math.min(its[i].p+bsp*dt,lim));}
        if(its.length&&its[0].p>=1){CARRY=Math.min(BGAP,its[0].p-1);const ok=push(b,its[0].t,b.dir);CARRY=0;
          if(ok)its.shift();else its[0].p=1;}
        break;}
      case 'splitter':
        if(b.item){b.item.p+=bsp*2*dt;if(b.item.p>=1){b.item.p=1;const back=(b.item.ed+2)%4;
          // "only" sides listing this item take it; otherwise it's shared among Any sides and "not" sides that don't list it. Off sides never send.
          const R=b.filters.map(sideRule),t=b.item.t,match=R.some((r,d)=>d!==back&&r.m==='only'&&r.i.includes(t));
          const ok=r=>match?r.m==='only'&&r.i.includes(t):r.m==='any'||(r.m==='not'&&!r.i.includes(t));
          for(let k=0;k<4;k++){const d=(b.rr+k)%4;if(d===back||!ok(R[d]))continue;if(push(b,t,d)){b.rr=(d+1)%4;b.item=null;break;}}}}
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
        UI.toast(ICON[o.item],'Order missed','bad');UI.sound('fail');
        if(S.strikes>=S.maxStrikes){gameOver();return;}}
    }
    if(S.orders.length<MAX_ORDERS){
      if(S.orders.length===0&&S.nextOrder>5)S.nextOrder=5;
      S.nextOrder-=dt;
      if(S.nextOrder<=0){genOrder();S.nextOrder=Math.max(14,38-level()*1.1);}
    }
  } // outposts have no time limit: time only decides the time-par star
  if(S.mode==='lh')lhStep(dt);
  for(const f of S.floats)f.life-=dt;S.floats=S.floats.filter(f=>f.life>0);
  if(S.shake>0)S.shake-=dt;
}
function lhStep(dt){
  for(let i=S.contracts.length-1;i>=0;i--){const o=S.contracts[i];o.left-=dt;
    if(o.left<=0){S.contracts.splice(i,1);UI.toast(ICON[o.item],'Contract expired');}}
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
function bundleHTML(c,cls){return Object.entries(c).filter(([k,n])=>n>0).map(([k,n])=>`<span class="bundle${cls?' '+cls:''}">${itemImg(k)}${fmtN(n)}</span>`).join('');}
function resCost(id){if(id.startsWith('up:'))return upgCostAt(S.upg[id.slice(3)]);const x=RESEARCH.find(y=>y.id===id);return x?x.cost:{};}
function resLeft(a){return Object.entries(resCost(a.id)).reduce((s,[k,n])=>s+Math.max(0,n-(a.got[k]||0)),0);}
function resProgress(a){const tot=Object.values(resCost(a.id)).reduce((s,n)=>s+n,0);return tot?1-resLeft(a)/tot:1;}
function lhDeliver(t){
  S.shipped[t]=(S.shipped[t]||0)+1;
  let c=null;for(const o of S.contracts)if(o.item===t&&o.got<o.qty&&(!c||o.left<c.left))c=o;
  if(c){c.got++;if(c.got>=c.qty){gainC(c.bonus);S.contracts.splice(S.contracts.indexOf(c),1);
    UI.toast(ICON[t],'Contract filled','good');UI.sound('reward');float(HX+1,HY,'+bonus',PAL.good,1.6);S.nextContract=Math.min(S.nextContract,20);}}
  const m=MILESTONES[S.ms];
  if(m&&(S.shipped[m.item]||0)>=m.n){S.ms++;gainC(m.bonus);S.msg=m.msg;
    UI.toast('trophy','Milestone shipped','accent');UI.sound('win');}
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
      UI.toast(ICON[t],'Order filled','good');UI.sound('reward');float(HX+1,HY,'+bonus',PAL.good,1.6);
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
    const r=sideRule(b.filters&&b.filters[d]);
    if(r.m==='off'){c.fillStyle='rgba(0,0,0,.5)';c.fillRect(T/2-9,-9,6,18);c.fillStyle=PAL.bad;c.fillRect(T/2-8,-8,4,16);} // a closed gate across the edge
    else if(r.m!=='any'){const on=out||!!b.icon,col=r.m==='not'?PAL.bad:PAL.filter;c.globalAlpha*=on?1:.45;
      c.fillStyle=col;c.beginPath();c.moveTo(T/2-1,0);c.lineTo(T/2-5,-4.5);c.lineTo(T/2-5,4.5);c.closePath();c.fill();
      for(let k=1;k<Math.min(r.i.length,3);k++){c.beginPath();c.arc(10.5-k*4.5,-8.5,1.8,0,7);c.fill();} // one pip per extra item
      c.fillStyle='#0e1a19';c.beginPath();c.arc(10.5,0,6.4,0,7);c.fill();c.strokeStyle=col;c.lineWidth=1.4;c.stroke();
      c.translate(10.5,0);c.rotate(-d*Math.PI/2);drawItem(c,r.i[0],0,0,4.6);
      if(r.m==='not'){c.strokeStyle=col;c.lineWidth=1.6;c.beginPath();c.moveTo(-4.5,4.5);c.lineTo(4.5,-4.5);c.stroke();}
      c.globalAlpha/=on?1:.45;}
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
  if(b.type==='depot'){plate(c,px,py,PAL.hub,PAL.accent); // loading bay: roll-up door with slats, a lit bay lamp
    c.fillStyle='#3a3220';rr(c,cx-11,cy-9,22,17,2);c.fill();c.strokeStyle=PAL.accent;c.lineWidth=1.6;
    for(const y of [-5,-1,3])  {c.beginPath();c.moveTo(cx-9,cy+y);c.lineTo(cx+9,cy+y);c.stroke();}
    c.fillStyle=PAL.accent;c.fillRect(cx-12,cy+9,24,2.5);c.beginPath();c.arc(cx,cy-12,1.8,0,7);c.fill();return;}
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
    c.fillStyle=PAL.accent;c.font=`400 22px ${FONT_SIGN}`;c.textAlign='center';c.textBaseline='middle';c.fillText('HUB',px+s/2,py+s/2);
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
        c.strokeStyle=ok?PAL.accent:PAL['text-2'];c.fillStyle=c.strokeStyle;c.lineWidth=2;c.beginPath();c.moveTo(mx-w/2+14,my+8);c.lineTo(mx-w/2+14,my-8);c.stroke();c.beginPath();c.moveTo(mx-w/2+14,my-8);c.lineTo(mx-w/2+22,my-5);c.lineTo(mx-w/2+14,my-2);c.fill(); // survey stake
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
      c.font=`400 13px ${FONT_SIGN}`;c.textAlign='center';c.textBaseline='middle';const lw=c.measureText('HOLD').width+14;
      c.fillStyle='rgba(12,16,21,.9)';rr(c,cx-lw/2,cy-T*.95-10,lw,20,10);c.fill();c.fillStyle=PAL.accent;c.fillText('HOLD',cx,cy-T*.95);c.lineWidth=1;}}
  // selection ring (breathing)
  if(sel&&S.bs.includes(sel)){const br=UI.reduced()?0:Math.sin(now/260)*1.5;c.strokeStyle=PAL['text-1'];c.lineWidth=2.5;rr(c,sel.x*T-1-br,sel.y*T-1-br,T+2+2*br,T+2+2*br,10);c.stroke();c.lineWidth=1;}
  else if(sel&&sel.type==='hub'){c.strokeStyle=PAL['text-1'];c.lineWidth=2.5;rr(c,HX*T-2,HY*T-2,3*T+4,3*T+4,14);c.stroke();c.lineWidth=1;}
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
  // in-world numbers (+1, +bonus) float up and fade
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
  splitter:'Shares items out its other sides. Each side can take <b>Only</b> some items, <b>All but</b> some, or be <b>Off</b>.',
  tunnel:'Two tunnels, same direction, up to <b>4 tiles</b> apart.',
  storage:'Holds <b>60</b> items. Releases when there is room.',
  depot:'Takes deliveries like the hub. Put it <b>next to the ore</b>.',
  delete:'Tap or drag to remove. <b>Full refund.</b>',
  inspect:'Tap a building to see and change it.'};
let sel=null;
const f1=x=>Number(x.toFixed(1));
function fmtT(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function dispatch(text){
  const m=/^(Head office|Foreman|Survey says|Survey|Radio from (\w+)|Last order from (\w+))[:,]?\s*/i.exec(text),who=m?(m[2]?m[2]+' site radio':m[3]?m[3]+' dispatch':m[1].replace(/ says$/,'')):'Site radio';
  const body=m&&!m[3]?text.slice(m[0].length):text,head=/^head office/i.test(who);
  return `<div class="quote${head?' quote--letter':''}"><span class="quote__from">${head?'Head office':who}</span><span>${body.charAt(0).toUpperCase()+body.slice(1)}</span></div>`;
}
function fmtS(s){return s<60?s.toFixed(1)+'s':fmtT(s);}
const fmtPar=s=>s<600?Math.round(s)+'s':fmtT(s); // pars and bests on slips
const G=(n,c)=>UI.icon(n,c);
function itemImg(t,cls){return `<img alt="${ITEMS[t].name}" src="${ICON[t]}"${cls?` class="${cls}"`:''}>`;}

// ---------- dock ----------
function toolLocked(id){return S.mode==='lh'&&!S.tools.includes(id)&&BUILD.includes(id);}
function buildTools(){
  const dock=$('dock');dock.innerHTML='';
  const slot=(id)=>{
    const key=KEYS[id],locked=toolLocked(id);
    const art=id==='delete'?G('trash'):id==='inspect'?G('pointer'):`<img alt="" src="${toolIcon(id,id==='assembler'?recipe:'')}">`;
    const b=UI.h(`<button class="tool${id==='delete'?' tool--danger':''}${locked?' is-locked':''}" data-tool="${id}" aria-label="${NAME[id]}" ${locked?'style="opacity:.4"':''}>
      ${art}<span class="lbl">${NAME[id]}</span>${BCOST[id]?`<span class="cost">${Object.entries(BCOST[id]).slice(0,2).map(([k,n])=>`${n}<img alt="" src="${ICON[k]}">`).join('')}</span>`:''}${locked?`<span class="lock">${G('lock','glyph glyph--sm')}</span>`:''}<span class="kbd">${key||''}</span></button>`);
    let lp=0,lpFired=false;
    b.title=NAME[id]+(key?` (${key})`:'');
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
  const list=S.mode==='lh'?BUILD:BUILD.filter(id=>S.tools.includes(id)); // long haul shows locked tools too
  list.forEach(id=>sc.append(slot(id)));
  dock.append(sc,UI.h('<span class="dock__sep"></span>'),slot('delete'));
  const more=()=>sc.classList.toggle('has-more',sc.scrollLeft+sc.clientWidth<sc.scrollWidth-4);sc.onscroll=more;requestAnimationFrame(()=>{fitDock();more();});
}
function fitDock(){
  const sc=$('dockScroll');if(!sc)return;sc.style.removeProperty('--tool');
  if(matchMedia('(min-width:1000px)').matches)return; // the side rack scrolls vertically
  const w=sc.clientWidth-8,n=Math.max(1,Math.floor((w+2)/62));sc.style.setProperty('--tool',Math.floor((w-(n-1)*2)/n)+'px');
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
      const miss=Object.entries(RECIPES[b.recipe].in).find(([k,n])=>(b.inv[k]||0)<n);return ['warn',`Needs ${miss?itemImg(miss[0],'ic16'):''}`];}
    case 'storage':return [b.store.length>=STORE_CAP?'bad':'',`${G('crate')}${b.store.length}/${STORE_CAP}`];
    case 'lab':{const n=Object.values(b.packs).reduce((a,v)=>a+v,0);return !S.resActive?['warn',`${G('flask')}No research`]:b.timer>0?['good',`${G('flask')}${Math.round(resProgress(S.resActive)*100)}%`]:['warn',`${G('warn')}Needs packs`];}
    case 'belt':return ['',`${b.items.length} item${b.items.length===1?'':'s'}`];
    case 'tunnel':return b.role==='out'?['','Exit']:b.partner?['good',`${G('check')}Linked`]:['bad',`${G('warn')}No exit`];
    case 'splitter':{const n=b.filters.filter(Boolean).length;return n?['',`${n} side rule${n>1?'s':''}`]:['','Even split'];}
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
    case 'smelter':return b.cur?`${itemImg(SMELT[b.cur].out)} <b>${f1(60/SMELT[b.cur].time*am)}</b>/min max${feedHTML(SMELT[b.cur].out)}`:`Queue ${b.inQ.length}/4<div>Plate, wire 60/min. Glass 30/min.</div>`;
    case 'assembler':{const r=RECIPES[b.recipe];return `${itemImg(b.recipe)} <b>${f1(60/r.time*am)}</b>/min max<div class="pop-row">${Object.entries(r.in).map(([k,v])=>`${itemImg(k)} ${b.inv[k]||0}/${v}`).join(' &nbsp; ')}</div>${feedHTML(b.recipe)}`;}
    case 'lab':{const e=Object.entries(b.packs).filter(([k,n])=>n>0);return (e.length?`<div class="pop-row">${e.map(([k,v])=>`${itemImg(k)} ${v}`).join(' &nbsp; ')}</div>`:'Empty')+(S.resActive?'':'<div>Pick a project in the book</div>');}
    case 'storage':{const c={};for(const t of b.store)c[t]=(c[t]||0)+1;return Object.keys(c).length?`<div class="pop-row">${Object.entries(c).map(([k,v])=>`${itemImg(k)} ${v}`).join(' &nbsp; ')}</div>`:'Empty';}
    case 'belt':return `Up to <b>${f1(60*beltSpeed()/BGAP)}</b>/min`;
    default:return TOOL_INFO[b.type]||'';
  }
}
function recipeChip(rec,onClick){const b=UI.h(`<button class="chip">${itemImg(rec)}<span>${ITEMS[rec].name}</span>${G('down','glyph glyph--sm')}</button>`);b.onclick=onClick;return b;}
// a side rule as a small icon: the first item (struck through for "not"), or a stop for a closed side
function sideIcon(f,cls){const r=sideRule(f);if(r.m==='any')return '';if(r.m==='off')return `<span class="side-ic side-ic--off ${cls||''}">${G('close','glyph glyph--sm')}</span>`;
  return `<span class="side-ic${r.m==='not'?' side-ic--not':''} ${cls||''}">${itemImg(r.i[0],cls)}${r.i.length>1?`<small>${r.i.length}</small>`:''}</span>`;}
function sidesChip(filters,onClick){
  const set=filters.map(f=>sideIcon(f,'ic16')).filter(Boolean);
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
  const key=[tool,b?b.x+','+b.y+b.type:'',b?b.recipe||'':recipe,JSON.stringify(b?(b.filters||[]):splitTpl)].join('|');
  const rot=$('bRot');
  const canRot=b?ROTATABLE.includes(b.type):ROTATABLE.includes(tool);
  rot.disabled=!canRot;rot.style.setProperty('--dir',`${(b?b.dir:gdir)*90}deg`);
  if(key===trayKey){updateTrayStatus();return;}
  trayKey=key;
  const parts=[];
  if(b){
    const art=b.type==='hub'?G('target'):`<img alt="" src="${toolIcon(b.type,b.recipe)}">`;
    const pill=b.type==='hub'?`<span class="status-pill" id="selStatus"></span>`:UI.infoBtn(detailHTML(b),'Details').replace('class="info-dot"','class="status-pill status-pill--btn" id="selStatus"');
    parts.push(UI.h(`<div class="tray__name tray__name--stack">${art}<span class="nm"><span>${b.type==='assembler'?ITEMS[b.recipe].name+`<span class="ins-mini">${recipeInputs(b.recipe)}</span>`:NAME[b.type]}</span>${pill}</span></div>`));
    if(b.type==='assembler'){const c=UI.h(`<button class="chip">${G('card','glyph glyph--sm')}<span>Recipe</span></button>`);c.onclick=()=>openRecipePicker(b);parts.push(c);}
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
  UI.sound('rotate');renderTray();
}

// ---------- pickers ----------
function recipeInputs(k){return Object.entries(RECIPES[k].in).map(([i,n])=>`${n>1?n+'×':''}<img alt="" src="${ICON[i]}">`).join('+')+`<span class="ins-rate">${f1(60/RECIPES[k].time)}/min</span>`;}
function refreshAsmSlot(){const im=document.querySelector('.tool[data-tool="assembler"] img');if(im)im.src=toolIcon('assembler',recipe);}
function openRecipePicker(b){
  const cur=b?b.recipe:recipe;
  const locked=new Set(ALL_RECIPES.filter(k=>!S.recipes.includes(k)));
  const items=S.mode==='camp'?S.recipes:ALL_RECIPES;
  const sh=UI.sheet({title:'Recipe',iconSrc:b?toolIcon('assembler',cur):toolIcon('assembler'),sub:b?'Assembler':'New assemblers',
    info:'Inputs, then output per minute. 3-input recipes: feed three sides.',
    body:UI.itemPicker({items,cats:CATS,icon:k=>ICON[k],name:k=>ITEMS[k].name,selected:cur,locked,inputs:recipeInputs,
      onPick:k=>{if(b){if(b.recipe!==k){beginOp();record(b.x,b.y);setRecipeOn(b,k);endOp();}}else recipe=k;
        trayKey='';renderTray();refreshAsmSlot();setTimeout(()=>sh.close(),140);}})});
}
function openSplitEditor(b){
  const cur=cloneSides(b?b.filters:splitTpl);let editing=null,draft=null,saveDefault=false;
  const body=UI.h(`<div style="display:flex;flex-direction:column;gap:var(--s3)"></div>`);
  const cross=UI.h(`<div class="splitter-ed"></div>`);
  const pick=UI.h(`<div style="display:flex;flex-direction:column;gap:var(--s2)"></div>`);
  const nbArt=d=>{if(!b)return '';const nb=cell(b.x+DX[d],b.y+DY[d])?.b;if(!nb)return '';
    if(!acceptsFrom(nb,d))return '';
    return `<span class="nb"><img alt="" src="${nb.type==='hub'?ICON.robot:toolIcon(nb.type,nb.recipe)}"></span>`;};
  const pos=[{d:3,area:'1 / 2'},{d:2,area:'2 / 1'},{d:0,area:'2 / 3'},{d:1,area:'3 / 2'}];
  const isInput=d=>b&&(()=>{const nb=cell(b.x+DX[d],b.y+DY[d])?.b;return nb&&!acceptsFrom(nb,d)&&nb.dir===(d+2)%4;})();
  const slotLabel=r=>r.m==='any'?'Any':r.m==='off'?'Off':r.m==='not'?'All but':r.i.length>1?`${r.i.length} items`:ITEMS[r.i[0]].name.split(' ')[0];
  const MODES=[{id:'any',label:'Any'},{id:'only',label:'Only'},{id:'not',label:'All but'},{id:'off',label:'Off'}];
  const HINT={any:'Shares every item no <b>Only</b> side takes.',only:'Takes the items you tick, ahead of the shared sides.',
    not:'Shares like <b>Any</b>, except the items you tick.',off:'Closed: nothing goes in or out this side.'};
  const edit=d=>{editing=editing===d?null:d;draft=editing==null?null:{...sideRule(cur[d]),i:sideRule(cur[d]).i.slice()};};
  const commit=()=>{cur[editing]=packSide(draft.m,draft.i);drawCross();};
  function drawCross(popD){
    cross.innerHTML='';
    for(const {d,area} of pos){
      const f=cur[d],r=sideRule(f),inp=isInput(d)&&r.m!=='off';
      const s=UI.h(`<button class="side-slot${r.m==='only'?' is-set':''}${r.m==='not'?' is-not':''}${r.m==='off'?' is-off':''}${editing===d?' is-editing':''}${inp?' is-input':''}${popD===d?' pop':''}" style="grid-area:${area}" aria-label="${SIDE_NAMES[d]} side">
        ${inp?G('chev'):sideIcon(f)||G('any')}<span>${inp?'Input':slotLabel(r)}</span>${nbArt(d)}</button>`);
      if(inp)s.querySelector('.glyph').style.transform=`rotate(${[180,270,0,90][d]}deg)`;
      if(inp)s.disabled=true;
      s.onclick=()=>{if(inp)return;edit(d);UI.sound('tick');drawCross();drawPick();if(editing!=null)requestAnimationFrame(()=>pick.scrollIntoView({behavior:UI.reduced()?'auto':'smooth',block:'start'}));};
      cross.append(s);
    }
    cross.append(UI.h(`<div class="splitter-core" style="grid-area:2 / 2"><img alt="" src="${toolIcon('splitter')}"></div>`));
  }
  function drawPick(){
    pick.innerHTML='';
    if(editing==null){pick.append(UI.h(`<p class="lede" style="text-align:center">Tap a side to set what leaves it</p>`));return;}
    pick.append(UI.h(`<div class="section-label">${SIDE_NAMES[editing]} side</div>`));
    const hint=UI.h(`<p class="lede">${HINT[draft.m]}</p>`),grid=UI.h(`<div></div>`);
    const drawGrid=()=>{grid.innerHTML='';if(draft.m!=='only'&&draft.m!=='not')return;
      grid.append(UI.itemPicker({items:Object.keys(ITEMS),cats:CATS,icon:k=>ICON[k],name:k=>ITEMS[k].name,multi:true,selected:draft.i,
        onPick:k=>{const j=draft.i.indexOf(k);if(j<0)draft.i.push(k);else draft.i.splice(j,1);commit();}}));};
    pick.append(UI.seg(MODES,draft.m,m=>{draft.m=m;hint.innerHTML=HINT[m];commit();drawGrid();}),hint,grid);drawGrid();
  }
  drawCross();drawPick();
  body.append(cross,pick);
  if(b){const row=UI.h(`<button class="row">${G('tag')}<span class="row__label">Use for new splitters</span><span class="switch"></span></button>`);
    row.onclick=()=>{saveDefault=!saveDefault;row.querySelector('.switch').classList.toggle('is-on',saveDefault);UI.sound('tick');};body.append(row);}
  const foot=UI.h(`<div style="display:contents"><button class="btn btn--secondary"><span>Reset sides</span></button><button class="btn btn--primary">${G('check')}<span>Lock in</span></button></div>`);
  const [bReset,bDone]=foot.querySelectorAll('button');
  const sh=UI.sheet({title:'Splitter',sub:b?'Set each side':'New splitters',iconSrc:toolIcon('splitter'),size:'full',
    info:'Items go to an <b>Only</b> side that lists them first. Everything else shares the <b>Any</b> sides and the <b>All but</b> sides that don\'t list it. <b>Off</b> sides are closed. Full machines are skipped.',body,foot});
  bReset.onclick=()=>{cur.fill(null);editing=null;draft=null;drawCross();drawPick();UI.sound('tick');};
  bDone.onclick=()=>{
    if(b){beginOp();record(b.x,b.y);b.filters=cloneSides(cur);endOp();if(saveDefault)splitTpl=cloneSides(cur);}else splitTpl=cloneSides(cur);
    trayKey='';renderTray();sh.close(true);UI.sound('confirm');};
}

// ---------- book (recipes, upgrades, research) ----------
function startUpgrade(id){if(S.resActive)return;S.resActive={id:'up:'+id,got:{}};UI.toast('flask','Lab project started','info');UI.sound('confirm');if(S.mode==='lh')lhSave();updateUI();}
function ratesHTML(){
  const mm=minerMult(),am=machMult(),drill=60/MINER_TIME*mm,belt=60*beltSpeed()/BGAP;
  const pl=(v,w)=>`${f1(v)} ${w}${f1(v)===1?'':'s'}`;
  let h=`<div class="kv"><span class="chip chip--ghost"><img alt="" src="${toolIcon('miner')}">${f1(drill)}/min</span><span class="chip chip--ghost"><img alt="" src="${toolIcon('belt')}">${f1(belt)}/min</span></div><div class="rows">`;
  for(const k in SMELT){const s=SMELT[k],r=60/s.time*am;
    h+=`<div class="row" style="cursor:default">${itemImg(k,'ic24')}${G('chev','glyph glyph--sm')}${itemImg(s.out,'ic24')}<span class="row__label">${ITEMS[s.out].name}<small>${pl(r/drill,'drill')} per smelter</small></span><span class="row__trail">${f1(r)}/min</span></div>`;}
  const book=S.mode!=='shift'?S.recipes:ALL_RECIPES;
  for(const k of book){const r=RECIPES[k],per=60/r.time*am;
    const needs=Object.entries(r.in).map(([i,n])=>{const q=n*per;return SMELT_OF[i]?pl(q/(60/SMELT[SMELT_OF[i]].time*am),'smelter'):pl(q/(60/RECIPES[i].time*am),ITEMS[i].name.toLowerCase());}).join(' + ');
    h+=`<div class="row" style="cursor:default;min-height:60px"><span class="cell ins" style="background:none;min-height:0;padding:0;animation:none;flex-direction:row;gap:2px">${recipeInputs(k).replace(/<img /g,'<img style="width:20px;height:20px" ')}</span>${G('chev','glyph glyph--sm')}${itemImg(k,'ic28')}<span class="row__label">${ITEMS[k].name}<small>${needs}</small></span><span class="row__trail">${f1(per)}/min</span></div>`;}
  return h+'</div>';
}
function costChips(c,got){return `<span class="kv">${Object.entries(c).map(([k,n])=>`<span class="bundle">${itemImg(k)}${got?(got[k]||0)+'/':''}${n}</span>`).join('')}</span>`;}
function upgradesHTML(){
  const a=S.resActive,lab=S.bs.some(b=>b.type==='lab');
  return (S.bs.some(b=>b.type==='lab')?'':`<div class="oos"><i class="lamp lamp--warn"></i><span>No lab on site. Build one and feed it data packs.</span></div>`)+'<div class="rows">'+UPG.map(u=>{const lv=S.upg[u.id],c=upgCostAt(lv),act=a&&a.id==='up:'+u.id;const art={belt:toolIcon('belt'),miner:toolIcon('miner'),machine:toolIcon('assembler')}[u.id];
    return `<div class="row${lab?'':' is-idle'}"><img alt="" src="${art}" style="width:28px;height:28px"><span class="row__label">${u.name}<span class="ticks" aria-label="Level ${lv}">${[0,1,2,3,4,5].map(k=>`<i class="${k<=lv?'on':''}"></i>`).join('')}</span><small>${u.rate(lv)} ${G('chev','glyph glyph--sm glyph--inline')} ${u.rate(lv+1)}</small><small>${costChips(c,act?a.got:null)}</small></span>
      ${act?`<span class="status-pill status-pill--warn">${Math.round(resProgress(a)*100)}%</span>`:(lab?`<button class="btn btn--secondary btn--buy" data-up="${u.id}" ${a?'disabled':''}>${G('flask')}Start</button>`:'')}</div>`;}).join('')+'</div>'
;
}
function resArt(id){if(id.startsWith('up:'))return toolIcon({belt:'belt',miner:'miner',machine:'assembler'}[id.slice(3)]);return ITEMS[id]?ICON[id]:id==='quartz'?ICON.glass:BCOST[id]?toolIcon(id):ICON.gear;}
function resState(x){return S.res.has(x.id)?'done':S.resActive&&S.resActive.id===x.id?'active':x.req.every(q=>S.res.has(q))?'open':'locked';}
function researchTreeHTML(selId){
  const rowH=118,h=5*rowH,X=c=>(c+.5)*100;
  let lines='';
  for(const x of RESEARCH)for(const q of x.req){const p=RESEARCH.find(y=>y.id===q);
    const x1=X(p.col),y1=p.tier*rowH+102,x2=X(x.col),y2=x.tier*rowH+2,my=y2-8,lit=S.res.has(q);
    lines+=`<path d="M${x1},${y1} V${my} H${x2} V${y2}" class="rline-l${lit?' is-lit':''}" vector-effect="non-scaling-stroke"/>`;}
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
    :`<button class="btn btn--primary btn--block" data-start="${x.id}">${G('flask')}<span>Start project</span></button>`;
  else if(st==='locked')act=`<div class="lede">${G('lock','glyph glyph--sm glyph--inline')} Needs ${x.req.filter(q=>!S.res.has(q)).map(q=>RESEARCH.find(y=>y.id===q).name).join(' + ')}</div>`;
  else if(st==='active')act=`<div class="lede">${G('flask','glyph glyph--sm glyph--inline glyph--info')} ${labs?`Feed packs into your ${labs} lab${labs>1?'s':''}`:'Build a Lab and feed it packs'}</div>`;
  return `<div class="rdetail fade-in"><div class="rdetail__head"><img alt="" src="${resArt(x.id)}"><div><b>${x.name}</b><small>${x.desc}</small></div>
    <span class="status-pill${st==='done'?' status-pill--good':st==='active'?' status-pill--warn':''}">${st==='done'?G('check')+'Done':st==='active'?Math.round(resProgress(a)*100)+'%':st==='locked'?G('lock')+'Locked':'Unlocked'}</span></div>
    <div class="need-list">${needs}</div>${act}</div>`;
}
function startResearch(id){
  const x=RESEARCH.find(y=>y.id===id);if(!x||S.res.has(id)||S.resActive||!x.req.every(q=>S.res.has(q)))return;
  S.resActive={id,got:{}};UI.toast('flask','Lab project started','info');UI.sound('confirm');lhSave();updateUI();
}
function completeResearch(){
  const id=S.resActive.id;S.resActive=null;
  if(id.startsWith('up:')){const u=id.slice(3);S.upg[u]++;UI.toast('flask',UPG.find(x=>x.id===u).name+' Lv '+S.upg[u],'good');UI.sound('win');if(S.mode==='lh')lhSave();return;}
  const x=RESEARCH.find(y=>y.id===id);S.res.add(x.id);
  S.tools=lhTools();S.recipes=lhRecipes();if(!S.recipes.includes(recipe))recipe=S.recipes[0]||'gear';
  buildTools();setTool(tool);UI.toast(resArt(x.id),x.name+' unlocked','good');UI.sound('win');lhSave();
}

// ---------- production planner ----------
function planFor(item,rate){
  const am=machMult(),drill=60/MINER_TIME*minerMult();
  if(ORE_ITEMS.includes(item))return {item,rate,machine:'miner',count:rate/drill,kids:[]};
  if(SMELT_OF[item]){const ore=SMELT_OF[item];return {item,rate,machine:'smelter',count:rate/(60/SMELT[ore].time*am),kids:[planFor(ore,rate)]};}
  const rc=RECIPES[item];return {item,rate,machine:'assembler',count:rate/(60/rc.time*am),kids:Object.entries(rc.in).map(([i,n])=>planFor(i,rate*n))};
}
function plannerOn(){try{return localStorage.getItem('throughput-planner')!=='0';}catch(e){return true;}}
function planHTML(item,rate,counts,noTotals){
  const tot={};
  const row=(n,d)=>{const m=n.machine,c=Math.ceil(n.count-1e-6);
    const key=m==='miner'?'miner:'+n.item:m;tot[key]=(tot[key]||0)+n.count;
    return `<div class="plan-row" style="--d:${d}">${itemImg(n.item)}<span class="plan-row__l">${ITEMS[n.item].name}<small>${counts?f1(n.rate)+'/min':(d?f1(n.rate)+'×':'')}</small></span>
      <span class="plan-row__m"><img alt="" src="${toolIcon(m,m==='assembler'?n.item:'')}">${counts?`<b>×${c}</b>`:''}</span></div>`+n.kids.map(k=>row(k,d+1)).join('');};
  const root=planFor(item,rate),tree=noTotals?root.kids.map(k=>row(k,0)).join(''):row(root,0);
  if(!counts||noTotals)return `<div class="plan">${tree}</div>`;
  const chips=Object.entries(tot).map(([k,v])=>{const [m,ore]=k.split(':');return `<span class="chip chip--ghost"><img alt="" src="${toolIcon(m)}">${ore?itemImg(ore,'ic16'):''}×${Math.ceil(v-1e-6)}</span>`;}).join('');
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
  const cell=k=>`<div class="slip__line">${itemImg(k)}<span>${ITEMS[k].name}</span><i></i><b>${fmtN(S.stock[k]||0)}</b></div>`;
  return `<div class="slip slip--tally"><div class="slip__head"><span class="slip__no">Stock</span><span>Counted at the hub</span></div>`+CATS.map(c=>{const ids=c.items.filter(k=>(S.stock[k]||0)>0||['ironOre','plate','wire'].includes(k));if(!ids.length)return '';
    return `<div class="stock__group"><div class="slip__sub">${c.name}</div>${ids.map(cell).join('')}</div>`;}).join('')+'</div>'
    +`<div class="section-label">Build costs</div><div class="rows">${BUILD.filter(t=>S.tools.includes(t)).map(t=>`<div class="row" style="cursor:default"><img alt="" src="${toolIcon(t)}" style="width:28px;height:28px"><span class="row__label">${NAME[t]}</span><span class="row__trail">${bundleHTML(BCOST[t],canAfford(BCOST[t])?'':'is-short')}</span></div>`).join('')}</div>`;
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
  UI.sheet({title:'Logbook',size:'full',body,onClose:()=>{S.paused=was;updateUI();}});
}

// ---------- goals sheet ----------
function goalRow(item,mid,trail,rate,rateLbl,open){
  return `<div class="goal-item${open?' is-open':''}"><button class="row goal-item__head">${itemImg(item,'ic28')}<span class="row__label">${mid}</span><span class="row__trail">${trail}</span>${G('down','glyph glyph--sm goal-item__chev')}</button>
    <div class="goal-item__tree">${plannerOn()?`<div class="plan-note">${G('clock','glyph glyph--sm')}<span>${rateLbl}</span><b>${f1(rate)}/min</b></div>`:`<div class="plan-note">${G('grid','glyph glyph--sm')}<span>Recipe</span></div>`}${planHTML(item,plannerOn()?rate:1,plannerOn(),true)}</div></div>`;
}
function openGoals(){
  const body=UI.h('<div style="display:flex;flex-direction:column;gap:var(--s3)"></div>');
  let title='Goals',sub='';const bar=(p,c)=>`<div class="bar ${c||''}" style="margin-top:6px"><i style="width:${Math.min(1,p)*100}%"></i></div>`;
  let rows=[];
  if(S.mode==='camp'){const L=LEVELS[S.level];title=L.name;sub=`Outpost ${S.level+1}`;
    body.append(UI.h(dispatch(L.brief).replace('class="quote','class="quote quote--slim')));
    rows=S.orders.map(o=>goalRow(o.item,`${ITEMS[o.item].name}`,`<b>${o.got}<small>/${o.qty}</small></b>`,o.qty/(L.par.time/60),`3-star pace, ${L.par.time}s`));
  }else if(S.mode==='shift'){title='Orders';sub=`Demand level ${level()}<span class="meta">${G('clock','glyph glyph--sm glyph--inline')} ${fmtT(S.nextOrder)}</span>`;
    rows=S.orders.map(o=>goalRow(o.item,`${ITEMS[o.item].name}<span class="meta">${o.got}/${o.qty}</span>${bar(o.left/o.total,o.left<20?'bar--urgent':'bar--time')}`,`<span class="kv">${bundleHTML(o.reward)}</span>`,Math.max(1,(o.qty-o.got)/Math.max(.2,o.left/60)),'To finish in time'));
  }else{title='Kessa Station';const m=MILESTONES[S.ms];sub=`Milestone ${Math.min(S.ms+1,MILESTONES.length)} of ${MILESTONES.length}`;
    body.append(UI.h(dispatch(S.msg)));
    if(m)rows.push(goalRow(m.item,`Ship ${m.n} ${ITEMS[m.item].name}${bar((S.shipped[m.item]||0)/m.n)}`,`<span class="kv">${bundleHTML(m.bonus)}</span>`,20,'Steady line'));
    rows=rows.concat(S.contracts.map(o=>goalRow(o.item,`${ITEMS[o.item].name}<span class="meta">${o.got}/${o.qty}</span>${bar(o.left/o.total,'bar--time')}`,`<span class="kv">${bundleHTML(o.bonus)}</span>`,Math.max(1,(o.qty-o.got)/Math.max(.2,o.left/60)),'To finish in time')));
  }
  rows=rows.map((h,i)=>i===0?h.replace('class="goal-item"','class="goal-item is-open"'):h);
  if(S.mode==='camp')rows=rows.map((h,i)=>S.orders[i].got>=S.orders[i].qty?h.replace('goal-item__head','goal-item__head is-met'):h);
  const list=UI.h(`<div class="goal-list">${rows.join('')}</div>`);
  list.querySelectorAll('.goal-item__head').forEach(b=>b.onclick=()=>{b.parentElement.classList.toggle('is-open');UI.sound('tick');});
  body.append(list);
  if(S.mode==='camp'){const L=LEVELS[S.level];body.append(UI.h(`<div style="display:flex;flex-direction:column;gap:var(--s2)"><div class="section-label">Inspection</div>${parLines(L,loadCamp()[S.level],{t:S.time,c:buildCost()})}</div>`));}
  if(S.mode!=='camp'&&S.resActive)body.append(UI.h(`<div class="rdetail"><div class="rdetail__head"><img alt="" src="${resArt(S.resActive.id)}"><div><b>${S.resActive.id.startsWith('up:')?UPG.find(u=>'up:'+u.id===S.resActive.id).name:RESEARCH.find(x=>x.id===S.resActive.id).name}</b><small>Research, fed by labs</small></div><span class="status-pill status-pill--warn">${Math.round(resProgress(S.resActive)*100)}%</span></div>${costChips(resCost(S.resActive.id),S.resActive.got)}</div>`));
  if(S.mode==='shift')body.append(UI.h(`<div class="order"><div class="order__line">${G('warn','glyph glyph--lg')}<span>Misses left<small class="meta">of ${S.maxStrikes}</small></span><b>${S.maxStrikes-S.strikes}</b></div><div class="order__line">${G('timecard','glyph glyph--lg')}<span>Orders shipped</span><b>${S.completed}</b></div></div>`));
  UI.sheet({title,sub,body,size:'full'});
}
// the two star targets as work-order lines. Briefing: each par with your best. Live (goals sheet): this run so far.
function parLines(L,rec,run){
  const one=(k,glyph,label,par,fmt)=>{const best=rec&&rec[k]!=null?rec[k]:null,hit=best!=null&&best<=par;
    return `<div class="order__line">${G(hit?'check':glyph,'glyph glyph--lg')}<span>${label}<small class="meta">${run?`now ${fmt(run[k])}`:best!=null?`best ${fmt(best)}`:''}</small></span><b>${k==='t'?par+'s':par}</b></div>`;};
  return `<div class="order order--par">${one('t','clock','Time par',L.par.time,v=>fmtS(v))}${one('c','nut','Parts par',L.par.cost,v=>String(v))}</div>`;
}

// ---------- HUD ----------
function goalChip(img,val,pct,cls,barCls){return `<button class="goal ${cls||''}">${img}<span class="gl"><span class="gv">${val}</span><span class="bar ${barCls||''}"><i style="width:${Math.round(pct*100)}%"></i></span></span></button>`;}
function ghostChip(inner,cls){return `<button class="goal goal--ghost ${cls||''}">${inner}</button>`;}
// goal chips: full, then compact (no bars), then as many whole chips as fit plus a "+N" chip; never half a chip
function fitGoals(g){
  g.classList.remove('is-compact');[...g.children].forEach(k=>k.hidden=false);g.querySelector('.goal--more')?.remove();
  if(g.scrollWidth<=g.clientWidth+1)return;
  g.classList.add('is-compact');if(g.scrollWidth<=g.clientWidth+1)return;
  const kids=[...g.children].filter(k=>!k.classList.contains('goal--stack')),room=g.clientWidth-44;let used=0,hid=0;
  for(const k of kids){used+=k.offsetWidth+4;if(used>room){k.hidden=true;hid++;}}
  if(hid){const icons=kids.filter(k=>k.hidden).slice(0,3).map(k=>k.querySelector('img')?.outerHTML||'').join('');const m=UI.h(`<button class="goal goal--more" aria-label="${hid} more goals"><span class="spike">${icons}</span><small>+${hid}</small></button>`);m.onclick=openGoals;g.append(m);}
}
function updateHud(){
  // stockpile pill: shows what the active tool costs (have / need), else the basics
  const need=BUILD.includes(tool)?BCOST[tool]:null,keys=need?Object.keys(need):(S.stock.plate?['ironOre','plate']:['ironOre']);
  const sh=keys.slice(0,2).map(k=>`<span class="stk${need&&(S.stock[k]||0)<need[k]?' is-short':''}">${itemImg(k)}<b>${fmtN(S.stock[k]||0)}</b></span>`).join('');
  const sp=$('vStock');if(sp._h!==sh){sp._h=sh;sp.innerHTML=sh;$('goals')._h='';}
  let h='';
  if(S.mode==='camp'){const L=LEVELS[S.level];
    h+=S.orders.map(o=>goalChip(itemImg(o.item),`${o.got}<small>/${o.qty}</small>`,o.got/o.qty,o.got>=o.qty?'is-done':'')).join('');
    const tH=S.time<=L.par.time,cH=buildCost()<=L.par.cost;
    h+=`<button class="goal goal--ghost goal--stack"><span class="${tH?'hit':''}">${G('clock','glyph glyph--sm')}${fmtS(S.time)}<small>/${L.par.time}s</small></span><span class="${cH?'hit':''}">${G('nut','glyph glyph--sm')}${buildCost()}<small>/${L.par.cost}</small></span></button>`;
  }else if(S.mode==='shift'){
    h+=S.orders.map(o=>goalChip(itemImg(o.item),`${o.got}<small>/${o.qty}</small><small class="meta">${fmtT(o.left)}</small>`,o.got/o.qty,o.left<20?'is-urgent':'')).join('');
    h+=ghostChip([0,1,2].map(i=>`<span style="width:8px;height:8px;border-radius:2px;background:${i<S.maxStrikes-S.strikes?'var(--good)':'var(--bad)'}"></span>`).join(''));
  }
  if(S.mode!=='camp'&&S.resActive)h+=goalChip(`${G('flask','glyph glyph--sm glyph--info')}<img alt="" src="${resArt(S.resActive.id)}">`,`${Math.round(resProgress(S.resActive)*100)}<small>%</small>`,resProgress(S.resActive),'goal--res');
  if(S.mode==='lh'){const m=MILESTONES[S.ms];
    if(m)h+=goalChip(`${G('flag','glyph glyph--sm')}${itemImg(m.item)}`,`${Math.min(m.n,S.shipped[m.item]||0)}<small>/${m.n}</small>`,Math.min(1,(S.shipped[m.item]||0)/m.n));
    h+=S.contracts.map(o=>goalChip(itemImg(o.item),`${o.got}<small>/${o.qty}</small><small class="meta">${fmtT(o.left)}</small>`,o.got/o.qty,o.left<30?'is-urgent':'')).join('');
  }
  const g=$('goals');
  if(g._h!==h){g._h=h;g.innerHTML=h;g.querySelectorAll('button').forEach(b=>b.onclick=openGoals);fitGoals(g);}
}
function updateUI(){
  if(!S)return;
  updateHud();
  const bp=$('bPause');bp.innerHTML=G(S.paused?'play':'pause');bp.setAttribute('aria-label',S.paused?'Play':'Pause');bp.classList.toggle('is-stopped',S.paused&&!S.over);
  const bs=$('bSpeed');bs.classList.toggle('is-active',S.speed>1);bs.querySelector('.badge').hidden=S.speed<2;
  $('status').classList.toggle('is-open',S.paused&&!S.over&&!UI.current);
  updateUndo();updateTrayStatus();
  $('bRot').hidden=$('bUndo').hidden=!!screenEl;
}
function updateUndo(){const u=$('bUndo');if(u)u.disabled=!hist.length||S.over;}

// ---------- input ----------
let drag=null,lastBad=0;
const isMobile=()=>window.matchMedia('(max-width:760px)').matches;
const FINE=()=>matchMedia('(pointer:fine)').matches; // mouse: say click and scroll, not tap and pinch
function tileOf(e){const r=cv.getBoundingClientRect();const vx=(e.clientX-r.left)/r.width*VW,vy=(e.clientY-r.top)/r.height*VH;
  const fx=cam.x+vx/cam.z,fy=cam.y+vy/cam.z;return{x:Math.floor(fx),y:Math.floor(fy),vx,vy,fx,fy};}
const AIMABLE=t=>ROTATABLE.includes(t)&&t!=='belt';
// press on a machine and drag: its output turns toward the drag (one undo step)
function aimAt(d,e){const p=tileOf(e),dx=p.fx-(d.b.x+.5),dy=p.fy-(d.b.y+.5);if(Math.hypot(dx,dy)<.55)return false;
  const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3);
  if(dir!==d.b.dir){if(!d.rec){record(d.b.x,d.b.y);d.rec=true;}d.b.dir=dir;d.b.born=NOW();gdir=dir;UI.sound('rotate');UI.haptic(6);relink();trayKey='';renderTray();}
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
  if(!buyable(a,b)){UI.toast('plot','Claim the plot next door first');UI.sound('bad');return;}
  const cost=plotCost(),cnt={iron:0,copper:0,quartz:0,rock:0};
  for(let yy=b*LH.P;yy<(b+1)*LH.P;yy++)for(let xx=a*LH.P;xx<(a+1)*LH.P;xx++){const t=S.grid[yy][xx].t;if(t in cnt)cnt[t]++;}
  const was=S.paused;S.paused=true;updateUI();
  const tile={iron:PAL['ore-iron'],copper:PAL['ore-copper'],quartz:PAL['ore-quartz'],rock:'#4a524e'},cells=[];
  for(let yy=b*LH.P;yy<(b+1)*LH.P;yy++)for(let xx=a*LH.P;xx<(a+1)*LH.P;xx++){const t=S.grid[yy][xx].t;cells.push(`<i style="background:${tile[t]||PAL['surface-3']};color:${ORE[t]?ITEMS[ORE[t]].color:'transparent'}"${ORE[t]?' data-o':''}></i>`);}
  const line=(art,label,n)=>n?`<div class="receipt__row">${art}<span>${label}</span><b>${n}</b></div>`:'';
  UI.modal({title:'Claim plot',sub:`6 × 6 tiles, plot ${a+1}, ${b+1}`,body:`<div style="display:flex;gap:var(--s4);align-items:center"><div class="plotmap">${cells.join('')}</div>
    <div class="receipt" style="flex:1">${line(itemImg('ironOre','ic16'),'Iron',cnt.iron)}${line(itemImg('copperOre','ic16'),'Copper',cnt.copper)}${line(itemImg('quartz','ic16'),'Quartz',cnt.quartz)}${line(G('rock'),'Rock',cnt.rock)}${cnt.iron+cnt.copper+cnt.quartz+cnt.rock?'':'<div class="receipt__row"><span>Open ground</span></div>'}</div></div>
    <div class="order"><div class="order__line">${G('plot','glyph glyph--lg')}<span>Deed costs</span><span style="flex:none" class="kv">${bundleHTML(cost,canAfford(cost)?'':'is-short')}</span></div></div>`,dismissable:true,onClose:()=>{S.paused=was;updateUI();},
    actions:[{label:'Leave it',kind:'secondary',onClick:()=>{S.paused=was;updateUI();}},
      {label:'Sign deed',kind:'primary',icon:'plot',disabled:!canAfford(cost),onClick:()=>{payC(cost);S.bought++;S.owned.add(a+','+b);lhSave();UI.sound('reward');UI.toast('plot','Plot claimed','good');S.paused=was;updateUI();}}]});
}
function act(x,y,mode,dir){
  if(!cell(x,y))return;
  if(mode==='del'){const had=cell(x,y).b&&cell(x,y).b.type!=='hub';if(remove(x,y)){UI.sound('remove');UI.haptic(8);}return had;}
  const before=cell(x,y).b;
  if(place(x,y,tool,dir)){const b=cell(x,y).b;if(b&&b!==before){b.born=NOW();UI.sound('place');UI.haptic(10);}}
  else if(NOW()-lastBad>250){lastBad=NOW();S.bad={x,y,t:NOW()};UI.sound('bad');
    const mi=BUILD.includes(tool)&&missing(BCOST[tool]);
    if(mi)UI.toast(ICON[mi[0]],`${mi[1]} more ${ITEMS[mi[0]].name}`,'bad');
    else if(tool==='miner'&&!ORE[cell(x,y).t]&&cell(x,y).t!=='rock')UI.toast(ICON.ironOre,'Drills go on ore','bad');}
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
  if(short){const mi=missing(BCOST.belt);if(mi)UI.toast(ICON[mi[0]],`${mi[1]} more ${ITEMS[mi[0]].name}`,'bad');UI.sound('bad');}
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
  const d=drag;drag=null;
  if(e&&e.pointerType!=='mouse')hover=null; // touch has no hover once the finger lifts
  if(!d)return;
  switch(d.mode){
    case 'move':drag=d;dropMove();press=null;return;
    case 'pend':startPlace(d.p);drag=null;endOp();renderTray();return;
    case 'mine':return;
    case 'pan':if(!d.moved&&cell(d.p.x,d.p.y)){if(S.mode==='lh'&&!owns(d.p.x,d.p.y))claimPlot(d.p.x,d.p.y);else selectAt(d.p);}return;
    case 'select':selectAt(d.p);endOp();return;
    case 'aim':endOp();if(!d.placed&&(!d.moved||tool==='inspect')){sel=d.b;UI.sound('tick');}renderTray();return;
  }
  if(d.mode==='path'&&!(d.tapOn&&d.path.length===1)){commitPath(d.path);endOp();renderTray();return;}
  if(d.tapOn){curOps=null;sel=d.tapOn;UI.sound('tick');renderTray();return;} // a tap on an existing building selects it
  if(d.mode==='place'&&tool==='tunnel'&&e&&d.start){ // tunnel: press on the entrance, release on the exit
    const p=tileOf(e),s0=d.start;
    if(cell(p.x,p.y)&&(p.x!==s0.x||p.y!==s0.y)&&(p.x===s0.x||p.y===s0.y)){
      const dir=p.x>s0.x?0:p.x<s0.x?2:p.y>s0.y?1:3;
      const sb=cell(s0.x,s0.y).b;if(sb&&sb.type==='tunnel'){record(s0.x,s0.y);sb.dir=dir;}
      gdir=dir;if(!cell(p.x,p.y).b||cell(p.x,p.y).b.type==='tunnel')act(p.x,p.y,'place',dir);relink();
    }
  }
  endOp();renderTray();
}
cv.addEventListener('pointerup',e=>{mapTapT=performance.now();endDrag(e);});
cv.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;press=null;drag=null;endOp();});
cv.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hover=null;});
let mapTapT=-1e9;
window.addEventListener('keydown',e=>{
  if(UI.current||e.target.tagName==='INPUT')return;
  const k=e.key.toLowerCase();
  const t=Object.keys(KEYS).find(id=>KEYS[id].toLowerCase()===k);if(t){setTool(t);return;}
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
  UI.setToastTop($('hud').getBoundingClientRect().bottom+10);fitDock();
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
  if(!S.bs.length&&!Object.values(S.stock).some(v=>v>0))setTimeout(()=>UI.toast('pick','Hold ore to dig','info'),400);}

function showMenu(){
  if(S&&S.mode==='lh')lhSave();
  const camp=loadCamp(),done=LEVELS.filter((_,i)=>camp[i]).length,lh=lhLoad(),best=bestShift(),nextJob=LEVELS.find((_,i)=>!camp[i]&&unlocked(i));
  const el=UI.h(`<div class="screen screen--menu" role="main">
    <div class="screen__body">
      <div class="hero"><div class="logo">Throughput</div><canvas class="line-strip" width="800" height="160" aria-hidden="true"></canvas></div>
      <div class="menu-modes"><button class="mode" id="mCamp"><span class="mode__art mode__art--no">No. ${String(nextJob?LEVELS.indexOf(nextJob)+1:LEVELS.length).padStart(2,'0')}</span><span class="mode__txt"><b>Outposts</b><span>${done?`${G('star')}${totalStars()}/${LEVELS.length*3}<span class="meta">${nextJob?`Next: ${nextJob.name}, outpost ${LEVELS.indexOf(nextJob)+1}`:`All ${LEVELS.length} online`}</span>`:`${nextJob.name}, outpost 1 of ${LEVELS.length}`}</span></span></button>
      <button class="mode" id="mShift"><span class="mode__art mode__art--no">${best?`Best ${best}`:'Shift 1'}</span><span class="mode__txt"><b>Quick Shift</b><span>${best?`${G('trophy')}Best shift: ${best} orders`:'Orders until you miss three'}</span></span></button>
      <button class="mode" id="mLong"><span class="mode__art mode__art--no">${lh?`Plots ${lh.owned.length}`:'Day 1'}</span><span class="mode__txt"><b>Long Haul</b><span>${lh?`${G('trophy')}Milestone ${Math.min(lh.ms+1,MILESTONES.length)} of ${MILESTONES.length}`:'Kessa Station, from scratch'}</span></span></button></div>
      <div class="menu-foot">
        ${S&&S.started?`<button class="btn btn--secondary" id="mBack">${G('play')}<span>Resume</span></button>`:''}
        <button class="key" id="mHelp">${G('manual')}<span>Manual</span></button>
        <button class="key" id="mSet">${G('wrench')}<span>Settings</span></button>
      </div>
    </div></div>`);
  showScreen(el);runStrip(el.querySelector('.line-strip'));
  el.querySelector('#mCamp').onclick=()=>{UI.sound('tick');showLevels();};
  el.querySelector('#mShift').onclick=()=>{UI.sound('confirm');startGame(newShift,false);};
  el.querySelector('#mLong').onclick=()=>{UI.sound('confirm');startLongHaul();};
  el.querySelector('#mHelp').onclick=()=>showHelp();
  el.querySelector('#mSet').onclick=()=>showSettings();
  const back=el.querySelector('#mBack');if(back)back.onclick=()=>{hideScreen();S.paused=false;updateUI();};
}
// the title screen shows a running line drawn with the real machine art: drill, smelter, assembler, hub
function runStrip(cv2){
  if(!cv2)return;const c=cv2.getContext('2d'),N=10,sc=cv2.width/(N*T);
  const mk=(type,x,y,extra)=>Object.assign({type,x,y,dir:0,outQ:[],inQ:[],inv:{},recipe:'gear',filters:[null,null,null,null],ore:'ironOre',timer:0,item:null,role:'in',partner:1,store:[],items:[]},extra||{});
  // two lines: iron to gears on top, copper to circuits below; both run into the hub on the right
  const rows=[{ore:'ironOre',tile:'ore-iron',bar:'plate',part:'gear'},{ore:'copperOre',tile:'ore-copper',bar:'wire',part:'circuit'}];
  const line=rows.flatMap((r,y)=>[mk('miner',0,y,{ore:r.ore}),mk('belt',1,y),mk('belt',2,y),mk('smelter',3,y,{cur:r.ore}),mk('belt',4,y),mk('belt',5,y),mk('assembler',6,y,{recipe:r.part}),mk('belt',7,y),mk('belt',8,y)]);
  const draw=now=>{
    const t=now/1000;c.setTransform(sc,0,0,sc,0,0);
    for(let y=0;y<2;y++)for(let x=0;x<N;x++){c.fillStyle=(x+y)%2?PAL['world-ground']:PAL['world-ground-2'];c.fillRect(x*T,y*T,T,T);}
    rows.forEach((r,y)=>{c.fillStyle=PAL[r.tile];c.fillRect(1,y*T+1,T-2,T-2);});
    for(const b of line){c.save();drawBuilding(c,b,t,true);c.restore();}
    rows.forEach((r,y)=>{const carry={1:r.ore,2:r.ore,4:r.bar,5:r.bar,7:r.part,8:r.part};
      for(const x in carry)for(const k of [0,.5]){const u=(t*2+k+y*.25)%1;drawItem(c,carry[x],(+x+u)*T,y*T+T/2,7);}});
    plate(c,9*T,0,PAL.hub,PAL.accent);plate(c,9*T,T,PAL.hub,PAL.accent);
    c.save();c.beginPath();c.rect(9*T+5,5,T-10,2*T-10);c.clip();c.strokeStyle='rgba(242,193,46,.35)';c.lineWidth=5;
    for(let k=-3;k<6;k++){c.beginPath();c.moveTo(9*T+k*12,0);c.lineTo(9*T+k*12+2*T,2*T);c.stroke();}c.restore();
  };
  if(UI.reduced()){draw(0);return;}
  const loop=now=>{if(!cv2.isConnected||!screenEl||!screenEl.contains(cv2))return;draw(now);requestAnimationFrame(loop);};requestAnimationFrame(loop);
}
function settingsRows(){
  const sw=(k,label,on)=>`<button data-k="${k}" aria-pressed="${on}"><span class="switch${on?' is-on':''}"></span>${label}</button>`;
  const el=UI.h(`<div class="switches">${sw('sound','Sound',!UI.muted)}${sw('msfx','Machine hum',UI.machineSounds)}${sw('plan','Counts',plannerOn())}${sw('motion','Less motion',UI.reduced())}</div>`);
  const flip=(k,f)=>{const b=el.querySelector(`[data-k=${k}]`);b.onclick=()=>{const on=f();b.querySelector('.switch').classList.toggle('is-on',on);b.setAttribute('aria-pressed',on);UI.sound('tick');};};
  flip('sound',()=>{UI.setMuted(!UI.muted);return !UI.muted;});
  flip('msfx',()=>{UI.setMachineSounds(!UI.machineSounds);return UI.machineSounds;});
  flip('plan',()=>{const on=!plannerOn();try{localStorage.setItem('throughput-planner',on?'1':'0');}catch(_){}return on;});
  flip('motion',()=>{const on=!document.documentElement.classList.contains('reduce-motion');UI.setReduceMotion(on);return on;});
  return el;
}
function showSettings(){UI.sheet({title:'Settings',body:settingsRows()});}

// campaign map
function routePath(pts){let d=`M${pts[0][0]},${pts[0][1]}`;
  for(let i=0;i<pts.length-1;i++){const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;
    d+=` C${p1[0]+(p2[0]-p0[0])/6},${p1[1]+(p2[1]-p0[1])/6} ${p2[0]-(p3[0]-p1[0])/6},${p2[1]-(p3[1]-p1[1])/6} ${p2[0]},${p2[1]}`;}return d;}
// world map as a survey sheet: grid paper, hatched ore deposits, contour lines, a north arrow
function mapTerrain(w,land){
  const g=rng(WORLDS[w||0].seed),cs=getComputedStyle(document.documentElement),v=n=>cs.getPropertyValue('--'+n).trim();
  const cols=[v('ore-iron'),v('ore-copper'),v('ore-quartz'),v('ore-titan')]; // deposits in the canvas ore colours
  const th=WORLDS[w].theme||{},hatch=['#8f9cab','#c8743a','#d8ccff','#5cc8b4'],line=th.grid||v('line'),edge=th.edge||v('line-2');
  let h=`<rect x="-40" y="-40" width="440" height="680" fill="${th.g1||v('world-ground')}"/><defs>${cols.map((c,k)=>`<pattern id="ht${w}${k}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(${35+k*25})"><rect width="7" height="7" fill="${c}" opacity=".35"/><path d="M0 0V7" stroke="${hatch[k]}" stroke-width="1.4" opacity=".3"/></pattern>`).join('')}</defs>`;
  for(let x=0;x<=360;x+=30)h+=`<path d="M${x} 0V600" stroke="${line}" stroke-width="1" opacity=".55"/>`;
  for(let y=0;y<=600;y+=30)h+=`<path d="M0 ${y}H360" stroke="${line}" stroke-width="1" opacity=".55"/>`;
  const blob=(cx,cy,r,n)=>{let d='';for(let k=0;k<=n;k++){const a=k/n*Math.PI*2,rr=r*(.75+g()*.5);d+=(k?'L':'M')+(cx+Math.cos(a)*rr).toFixed(1)+','+(cy+Math.sin(a)*rr*.8).toFixed(1);}return d+'Z';};
  const W0=WORLDS[w],oreK={ironOre:0,copperOre:1,quartz:2,titanOre:3},rawOf=(it,out)=>{if(oreK[it]!=null)out.add(it);else if(SMELT_OF[it])out.add(SMELT_OF[it]);else for(const k in RECIPES[it].in)rawOf(k,out);return out;};
  LEVELS.slice(W0.from,W0.to).forEach((L,j)=>{const [px,py]=W0.pts[j],ores=[...Object.keys(L.quota).reduce((o,q)=>rawOf(q,o),new Set())].slice(-2);
    ores.forEach((o,k)=>{const a=g()*Math.PI*2,d=38+k*14;h+=`<path d="${blob(px+Math.cos(a)*d,py+Math.sin(a)*d*.8,12+g()*8,9)}" fill="url(#ht${w}${oreK[o]})" stroke="${cols[oreK[o]]}" stroke-width="1" opacity=".85"/>`;});});
  // each world's signature terrain, the thing its outposts are about; masked clear of every node and its label
  h+=`<mask id="clear${w}"><rect x="-40" y="-40" width="440" height="680" fill="#fff"/>${W0.pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="30" fill="#000"/><rect x="${x-52}" y="${y+22}" width="104" height="42" rx="6" fill="#000"/>`).join('')}</mask><g mask="url(#clear${w})">`;
  const wave=(y0,amp,seg)=>{let d=`M-20,${y0}`;for(let x=0;x<=380;x+=seg)d+=` Q${x+seg/2},${y0+(g()-.5)*amp*2} ${x+seg},${y0+(g()-.5)*amp}`;return d;};
  const flow=(x0,y0,x1,y1,amp)=>{let d=`M${x0},${y0}`;const n=6;for(let k=1;k<=n;k++){const t=k/n,x=x0+(x1-x0)*t+(g()-.5)*amp,y=y0+(y1-y0)*t+(g()-.5)*amp;d+=` T${x.toFixed(0)},${y.toFixed(0)}`;}return d;};
  if(w===0){ // Kessa IV: rock ridges cut the site; hills of grey stone
    for(const y of [175,330])h+=`<path d="${wave(y,10,40)}" fill="none" stroke="${v('world-rock')}" stroke-width="16" stroke-linecap="round" opacity=".9"/><path d="${wave(y-6,6,40)}" fill="none" stroke="${v('world-rock-edge')}" stroke-width="2" opacity=".8"/>`;
    for(const [cx,cy] of [[300,520],[70,90]])for(let k=1;k<=3;k++)h+=`<path d="${blob(cx,cy,k*16,14)}" fill="none" stroke="${edge}" stroke-width="1" opacity=".55"/>`;
  }else if(w===1){ // Vara: dune lines across the desert
    for(let y=20;y<600;y+=34)h+=`<path d="${wave(y,7,60)}" fill="none" stroke="${edge}" stroke-width="1.2" opacity=".35"/>`;
  }else if(w===2){ // Halcyon: meltwater channels and ice floes
    for(const [x0,y0,x1,y1] of [[-10,120,370,220],[-10,430,370,360]]){const d=flow(x0,y0,x1,y1,28);h+=`<path d="${d}" fill="none" stroke="#2c4a5f" stroke-width="14" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#5d86a3" stroke-width="1.5" stroke-dasharray="6 10"/>`;}
    for(let i=0;i<9;i++){const x=g()*360,y=g()*600;h+=`<path d="${blob(x,y,10+g()*14,6)}" fill="#8aa3b6" opacity=".16" stroke="#8aa3b6" stroke-width="1"/>`;}
  }else{ // Cinder: lava flows the route bends around, ash on the ground
    for(const [x0,y0,x1,y1] of [[-10,230,370,290],[-10,470,370,430]]){const d=flow(x0,y0,x1,y1,30);h+=`<path d="${d}" fill="none" stroke="#5a2412" stroke-width="12" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#e0703a" stroke-width="2" opacity=".8"/>`;}
    for(let i=0;i<60;i++)h+=`<circle cx="${(g()*360)|0}" cy="${(g()*600)|0}" r="${(1+g()*1.6).toFixed(1)}" fill="#6b5a52" opacity=".5"/>`;
  }
  h+='</g>';
  return h;
}
let mapWorld=null;
function seenWorlds(){try{return JSON.parse(localStorage.getItem('throughput-worlds')||'[]');}catch(e){return [];}}
const seenWorld=w=>seenWorlds().includes(w);
function showLevels(w){
  const camp=loadCamp(),ts=totalStars();
  let cleared=0;while(cleared<LEVELS.length&&camp[cleared])cleared++;
  if(w==null)w=mapWorld!=null?mapWorld:Math.max(0,worldOf(Math.min(cleared,LEVELS.length-1)));
  if(!unlocked(WORLDS[w].from))w=0;mapWorld=w;
  const introDue=w>0&&unlocked(WORLDS[w].from)&&!seenWorld(w);
  const land=matchMedia('(min-width:1000px)').matches,VW0=land?600:360,VH0=land?360:600; // wide screens lay the survey sheet sideways
  const W0=WORLDS[w],pts=land?W0.pts.map(([x,y])=>[600-y,x]):W0.pts,A=PAL.accent,local=Math.max(0,Math.min(cleared,W0.to)-W0.from);
  let nodes='';
  LEVELS.slice(W0.from,W0.to).forEach((L,j)=>{const i=W0.from+j;
    const [x,y]=pts[j],ok=unlocked(i),rec=camp[i],st=starsFor(i,rec),item=Object.keys(L.quota)[0],isNext=ok&&!rec;
    const fill=rec?'#2a2416':ok?'#1b2a38':'#141a20',stroke=rec?PAL.brass:ok?PAL['text-1']:PAL['line-2'];
    const lx=Math.max(48,Math.min(VW0-48,x));
    const above=false;
    const ny=above?y-46:y+41,sy=above?y-30:y+57;
    const hex=[0,1,2,3,4,5].map(k=>{const a=Math.PI/6+k*Math.PI/3;return (x+Math.cos(a)*22).toFixed(1)+','+(y+Math.sin(a)*22).toFixed(1);}).join(' ');
    nodes+=`<g class="onode${ok?'':' locked'}${isNext?' next':''}" data-i="${i}" ${ok?`role="button" tabindex="0" aria-label="Outpost ${i+1}, ${L.name}"`:'aria-hidden="true"'}>
      ${isNext?`<circle class="pulse" cx="${x}" cy="${y}" r="26" fill="none" stroke="${PAL.accent}" stroke-width="2"/>`:''}
      <g class="hexg"><circle cx="${x}" cy="${y}" r="26" fill="transparent"/><polygon points="${hex}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
      ${ok?`<image href="${ICON[item]}" x="${x-12}" y="${y-12}" width="24" height="24"/>`:`<g transform="translate(${x-9} ${y-9}) scale(.75)" stroke="${PAL['text-3']}" fill="none" stroke-width="2.4" stroke-linecap="round">${'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'}</g>`}</g>
      ${ok?`<text x="${lx}" y="${ny}" text-anchor="middle" class="halo onode-name" fill="${PAL['text-1']}">${L.name}</text>
      <g class="onode-stars">${[0,1,2].map(k=>`<path transform="translate(${lx-21+k*14} ${sy-11}) scale(.5)" d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill="${k<st?PAL.brass:PAL['line-2']}"/>`).join('')}</g>`:''}
    </g>`;
  });
  const el=UI.h(`<div class="screen screen--map" role="main">
    <div class="screen__bar"><button class="icon-btn" id="lBack" aria-label="Back">${G('back')}</button><div class="screen__title">${W0.name}</div><span class="pill pill--accent">${G('star')}<span><span class="v">${ts}</span><span class="sub">/${LEVELS.length*3}</span></span></span></div>
    <div class="world-tabs"></div>
    <div class="world-tech"><b>${W0.tag}</b>${W0.tech.filter(k=>RECIPES[k]||SMELT_OF[k]).slice(-3).map(k=>`<img alt="${ITEMS[k].name}" title="${ITEMS[k].name}" src="${ICON[k]}">`).join('')}</div>
    <div class="omap fade-in"><svg viewBox="0 0 ${VW0} ${VH0}" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Outposts">
      <g${land?' transform="translate(600 0) rotate(90)"':''}>${mapTerrain(w,land)}</g>
      <path d="${routePath(pts)}" fill="none" stroke="${PAL['line-2']}" stroke-width="3" stroke-dasharray="6 7" stroke-linecap="round"/>
      ${local>0||cleared>=W0.from?`<path d="${routePath(pts.slice(0,Math.min(local+1,pts.length)))}" fill="none" stroke="${PAL.brass}" stroke-width="3.5" stroke-linecap="round"/>`:''}
      ${nodes}</svg></div></div>`);
  const tabs=WORLDS.map((x,k)=>{const ok=unlocked(x.from),st=LEVELS.slice(x.from,x.to).reduce((a,_,j)=>a+starsFor(x.from+j),0);
    return {id:String(k),label:ok?`${x.name} <small>${st}/${(x.to-x.from)*3}</small>`:`${G('lock','glyph glyph--sm')}${x.name}`};});
  const sg=UI.seg(tabs,String(w),id=>{const k=+id;if(!unlocked(WORLDS[k].from)){UI.toast('lock','Clear '+LEVELS[WORLDS[k].from-1].name+' first');showLevels(w);return;}showLevels(k);});
  el.querySelector('.world-tabs').append(sg);
  showScreen(el);
  // first time a new world opens: show what it adds
  if(w>0&&unlocked(W0.from)){const seen=seenWorlds();
    if(!seen.includes(w)){seen.push(w);try{localStorage.setItem('throughput-worlds',JSON.stringify(seen));}catch(e){}
      setTimeout(()=>UI.modal({title:W0.name,sub:W0.tag,tint:W0.theme,
        body:`${dispatch(LEVELS[W0.from].brief)}<div class="slip slip--label"><div class="slip__head"><span class="slip__no">Manifest</span><span>Arriving on ${W0.name}</span></div>${W0.tech.map(k=>`<div class="slip__line">${itemImg(k)}<span>${ITEMS[k].name}</span><i></i><span class="slip__from">${RECIPES[k]?recipeInputs(k).replace(/<span class="ins-rate">.*<\/span>/,''):SMELT_OF[k]?itemImg(SMELT_OF[k]):''}</span></div>`).join('')}${W0.newTools.map(t=>`<div class="slip__line"><img alt="" src="${toolIcon(t)}"><span>${NAME[t]}</span><i></i><span class="slip__from">building</span></div>`).join('')}</div>
          <div class="fine"><span>Sites are ${W0.w} by ${W0.h} tiles. ${FINE()?'Drag with Select to pan, scroll to zoom.':'Drag to pan, pinch to zoom.'}</span></div>`,
        actions:[{label:'Survey',kind:'primary'}]}),350);}}
  el.querySelector('#lBack').onclick=()=>{UI.sound('tick');showMenu();};
  // wide screens: the brief docks beside the map, opened on the next job of this world
  const wide=matchMedia('(min-width:1000px)').matches;
  if(wide&&!introDue){let j=W0.from;while(j<W0.to-1&&camp[j])j++;if(unlocked(j))setTimeout(()=>{if(screenEl===el)showBrief(j);},60);}
  el.querySelectorAll('.onode:not(.locked)').forEach(g=>{const go=()=>{UI.sound('tick');showBrief(+g.dataset.i);};g.addEventListener('click',go);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});});
}
function showBrief(i){
  const L=LEVELS[i],rec=loadCamp()[i],item=Object.keys(L.quota)[0];
  const np=L.newp?(()=>{const n=L.newp,t=n==='filter'?'splitter':n;
    const art=ITEMS[n]?ICON[n]:toolIcon(t),label=n==='filter'?'Splitter filters':ITEMS[n]?ITEMS[n].name:NAME[t];
    return UI.infoBtn(NEW_PIECE[n]||TOOL_INFO[t],label).replace('class="info-dot"','class="newpiece"').replace('>?</button>',`><img alt="" src="${art}"><b><small>New on this job</small>${label}</b>${G('chev','glyph glyph--sm')}</button>`);})():'';
  const tol=(k,glyph,label,par,fmt)=>{const best=rec&&rec[k]!=null?rec[k]:null,hit=best!=null&&best<=par;
    return `<span class="${hit?'is-hit':''}">${G(hit?'check':'star','glyph')}${label} ${fmt(par)}${best!=null?` <small>best ${fmt(best)}</small>`:''}</span>`;};
  const body=`${dispatch(L.brief)}${np}
    <div class="slip"><div class="slip__head"><span class="slip__no">No. ${String(i+1).padStart(2,'0')}</span><span>Ship to hub</span></div>
      ${Object.entries(L.quota).map(([k,n])=>`<div class="slip__line">${itemImg(k)}<span>${ITEMS[k].name}</span><i></i><b class="slip__qty">${n}</b></div>`).join('')}
      <div class="slip__tol">${tol('t','clock','Time within',L.par.time,fmtPar)}${tol('c','nut','Parts within',L.par.cost,v=>String(v))}</div></div>
    ${i===0||WORLDS.some(w=>w.from===i)?`<div class="fine">${G('pick')}<span>Dig the first ore by hand. There is no time limit; the par only decides stars.</span></div>`:''}`;
  const foot=UI.h(`<button class="btn btn--primary btn--block">${G('play')}<span>Start</span></button>`);
  const dock=!!screenEl&&screenEl.classList.contains('screen--map');if(dock)screenEl.classList.add('has-dock');
  const sh=UI.sheet({docked:dock,onClose:()=>screenEl&&screenEl.classList.remove('has-dock'),title:L.name,sub:UI.stars(starsFor(i,rec)).replace('class="stars"','class="stars stars--sm"'),iconSrc:ICON[item],
    info:'The clock runs only while playing. Build while paused, then press play.',body,foot});
  foot.onclick=()=>{UI.sound('confirm');sh.close(true);startGame(()=>newLevel(i),true);
    const t=L.newp==='filter'?'splitter':L.newp;if(t&&BUILD.includes(t)&&t!=='miner')setTool(t);};
}
function levelWin(){
  S.over=true;S.paused=true;clearRun();
  const i=S.level,L=LEVELS[i],t=S.time,c=buildCost(),camp=loadCamp(),prev=camp[i];
  const rec={v:REC_V,t:prev&&prev.t!=null?Math.min(prev.t,t):t,c:prev&&prev.c!=null?Math.min(prev.c,c):c};camp[i]=rec;saveCamp(camp);
  const runStars=starsFor(i,{t,c}),next=i+1<LEVELS.length;
  UI.sound('win');
  const tolLine=(label,par,now,best,fmt)=>{const hit=now<=par;
    return `<span class="${hit?'is-hit':''}">${G(hit?'check':'star','glyph')}${label} ${fmt(now)} <small>of ${fmt(par)}</small>${best?' <span class="badge-best">Record</span>':''}</span>`;};
  UI.modal({title:L.name,sub:'Inspected and signed off',stamp:{text:'Online'},
    body:`<div class="slip slip--done"><div class="slip__head"><span class="slip__no">No. ${String(i+1).padStart(2,'0')}</span>${UI.stars(runStars,{animate:true})}</div>
      ${Object.entries(L.quota).map(([k,n])=>`<div class="slip__line">${itemImg(k)}<span>${ITEMS[k].name}</span><i></i><b class="slip__qty">${n}</b>${G('check','glyph slip__tick')}</div>`).join('')}
      <div class="slip__tol">${tolLine('Time',L.par.time,t,prev&&prev.t!=null&&t<prev.t,fmtPar)}${tolLine('Parts',L.par.cost,c,prev&&prev.c!=null&&c<prev.c,v=>String(v))}</div></div>`,
    actions:[{label:'Run again',kind:'secondary',onClick:()=>showBrief(i)},next?{label:'Next site',kind:'primary',icon:'chev',onClick:()=>{showLevels();setTimeout(()=>showBrief(i+1),120);}}:{label:'Map',kind:'primary',icon:'map',onClick:showLevels}]});
}
function gameOver(){
  S.over=true;S.strikes=S.maxStrikes;clearRun();updateHud();const b=bestShift();if(S.completed>b)setBestShift(S.completed);UI.sound('fail');
  const rec=S.completed>b&&S.completed>0;
  UI.modal({title:'Shift over',sub:S.time>=1?`Third miss at ${fmtT(S.time)}`:'Third order missed',stamp:{text:'Clocked out',tone:'bad'},
    body:`<div class="slip slip--card"><div class="slip__head"><span class="slip__no">Time card</span><span>On shift ${fmtT(S.time)}</span></div>
      <div class="slip__line"><span>Orders shipped</span><i></i><b class="slip__qty">${S.completed}</b></div>
      <div class="slip__line"><span>Items shipped</span><i></i><b class="slip__qty">${fmtN(S.earned)}</b></div>
      <div class="slip__tol"><span>${rec?'<span class="badge-best">Record</span> best shift so far':`Best shift: ${b} orders`}</span></div></div>`,
    actions:[{label:'Menu',kind:'secondary',onClick:showMenu},{label:'New shift',kind:'primary',icon:'timecard',onClick:()=>startGame(newShift,false)}]});
}
function showPauseMenu(){
  const was=S.paused;S.paused=true;updateUI();
  const key=(a,g,label)=>`<button class="row" data-a="${a}">${G(g)}<span class="row__label">${label}</span>${G('chev','glyph glyph--sm')}</button>`;
  const body=UI.h(`<div style="display:flex;flex-direction:column;gap:var(--s4)">
    <button class="btn btn--primary btn--block" data-a="resume">${G('play')}<span>Run the line</span></button>
    <div class="rows">${key('book','ledger','Logbook')}${key('help','manual','Operator manual')}${key('menu','exit','Main menu')}</div>
    <div class="rows"><button class="row" data-a="restart">${G('rewind')}<span class="row__label">${S.mode==='lh'?'Start the station over':S.mode==='camp'?'Restart this outpost':'Restart the shift'}</span></button></div></div>`);
  body.append(settingsRows());
  const sh=UI.sheet({title:'Line stopped',body,onClose:()=>{S.paused=was;updateUI();}});
  const on=(a,f)=>body.querySelector(`[data-a=${a}]`).onclick=f;
  on('resume',()=>{sh.close(true);S.paused=false;updateUI();});
  on('restart',()=>{
    if(S.mode==='camp'){sh.close(true);showBrief(S.level);}
    else if(S.mode==='shift'){sh.close(true);startGame(newShift,false);}
    else UI.modal({hazard:true,title:'Start over?',sub:'Erases Kessa Station and its land',dismissable:true,onClose:showPauseMenu,
      actions:[{label:'Keep it',kind:'secondary',onClick:showPauseMenu},{label:'Erase',kind:'danger',icon:'trash',onClick:()=>{lhClear();startLongHaul();}}]});});
  on('help',()=>showHelp(showPauseMenu));
  on('book',()=>{sh.close(true);openBook();});
  on('menu',()=>{sh.close(true);S.started=false;showMenu();});
}
function showHelp(back){
  const io=list=>list.map(([k,n])=>`${n>1?n+'×':''}${itemImg(k)}`).join('');
  const mover=(t,note)=>`<div class="spec"><img alt="" src="${toolIcon(t)}"><span class="spec__name">${NAME[t]}<small>${note}</small></span></div>`;
  const spec=(t,ins,out,note)=>`<div class="spec"><span class="spec__io">${ins}</span>${G('chev','glyph glyph--sm')}<img alt="" src="${toolIcon(t)}">${G('chev','glyph glyph--sm')}<span class="spec__io">${out}</span><span class="spec__name">${NAME[t]}<small>${note}</small></span></div>`;
  const body=`<div class="section-label">Machines</div><div>
    ${spec('miner',G('pick','glyph glyph--sm'),io([['ironOre',1]]),'On ore, 30/min')}
    ${spec('smelter',io([['ironOre',1]]),io([['plate',1],['wire',1],['glass',1]]),'Plate, wire 60/min, glass 30')}
    ${spec('assembler',io([['plate',2]]),io([['gear',1]]),'One recipe each')}
    ${spec('lab',io([['pack1',1]]),io([['pack2',1]]),'Packs into research')}</div>
    <div class="section-label">Moving things</div><div>
    ${mover('belt','Drag to lay a line. Two items per tile.')}${mover('splitter','Shares items out. Each side: Any, Only, All but or Off.')}${mover('tunnel','Runs under rock, up to 4 tiles.')}${mover('storage','Holds 60 items for later.')}</div>
    <div class="section-label">Hands</div>
    <dl class="legend">
      <dt>${G('pick')}Hold ore</dt><dd>Dig by hand, one ore per half second</dd>
      <dt>${G('pointer')}${FINE()?'Click':'Tap'}</dt><dd>Select a building to change it</dd>
      <dt>${G('move')}Hold, drag</dt><dd>Move a building</dd>
      <dt>${G('turn')}Drag off</dt><dd>Aim a machine's output</dd>
      <dt>${G('undo')}Undo</dt><dd>Takes back the last move</dd>
      ${S&&camOn()?`<dt>${G('move')}${FINE()?'Scroll, arrows':'Two fingers'}</dt><dd>${FINE()?'Zoom, and pan with WASD':'Pan and zoom'}</dd>`:''}
      <dt><span style="width:22px;display:grid;place-items:center"><span style="width:10px;height:10px;border-radius:50%;background:var(--bad)"></span></span>Red lamp</dt><dd>Output jammed</dd>
    </dl>`;
  const sh=UI.sheet({title:'Operator manual',size:'full',body,onClose:back});sh.body.classList.add('manual');
}
function startLongHaul(){
  const data=lhLoad();
  startGame(()=>newLongHaul(data),true);
  if(!data){
    const foot=UI.h(`<button class="btn btn--primary btn--block">${G('play')}<span>Open station</span></button>`);
    const sh=UI.sheet({title:'Kessa Station',sub:'Long Haul',dismissable:false,body:`${dispatch("Head office: the station is yours. No stock, no power on. Dig, build, and buy land as you grow. It keeps running while you're away.")}
      <div class="section-label">First order</div><div class="order"><div class="order__line">${itemImg('plate')}<span>Iron Plate</span><b>50</b></div></div>`,foot});
    foot.onclick=()=>{sh.close(true);S.paused=false;lhSave();updateUI();UI.sound('confirm');};
    return;
  }
  const away=Math.min(1200,Math.max(0,(Date.now()-data.saved)/1000));
  if(away>30){
    const p0=S.stock.plate||0,sh0=Object.values(S.shipped).reduce((a,b)=>a+b,0);
    for(let t=0;t<away;t+=.1)step(.1);
    const shipped=Object.values(S.shipped).reduce((a,b)=>a+b,0)-sh0;S.floats=[];
    UI.modal({title:'Station report',sub:`The line ran ${fmtT(away)} without you`,
      body:`<div class="receipt"><div class="receipt__row">${G('target')}<span>Shipped</span><b>${shipped}</b></div><div class="receipt__row is-hit">${itemImg('plate','ic16')}<span>Plates stocked</span><b>+${fmtN(Math.max(0,(S.stock.plate||0)-p0))}</b></div></div>`,
      actions:[{label:'Continue',kind:'primary',icon:'play',onClick:()=>{S.paused=false;lhSave();updateUI();}}]});
  }else{S.paused=false;updateUI();}
}

// ---------- chrome wiring ----------
$('bUndo').innerHTML=G('undo');$('bRot').innerHTML=G('turn')+'<i class="fab__dir"></i>';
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
    bs:saveBuildings()};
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
  S.stock=r.e===3&&r.stock?r.stock:{};S.resActive=r.resActive||null;S.time=r.time;S.orders=r.orders||S.orders;
  if(r.mode==='shift'){S.strikes=r.strikes;S.completed=r.completed;S.earned=r.earned;S.nextOrder=r.nextOrder;S.oid=r.oid;S.introduced=new Set(r.introduced||[]);S.upg=r.upg||S.upg;}
  loadBuildings(r.bs||[]);S.paused=true;trayKey='';renderTray();updateUI();
  UI.toast('play','Shift resumed','info');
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
window.__T={get S(){return S},RECIPES,ITEMS,SMELT,ORE,WORLDS,REC_V,parFor,loadCamp,starsFor,serializeRun,restoreRun,pathPlan,commitPath,cell,beginOp,endOp,dropMove,get hist(){return hist},beltCurve,handStep,get drag(){return drag},set drag(v){drag=v},newShift,newLongHaul,lhSave,lhLoad,startLongHaul,buyResearch:startResearch,startUpgrade,deliver,canAfford,missing,BCOST,claimPlot,cam,place,step,remove,undo,relink,newLevel,LEVELS,
  setRecipe:r=>recipe=r,setFilter:f=>splitTpl=f,setTool,showLevels,showBrief,levelWin,gameOver,showPauseMenu,showHelp,openBook,openGoals,openSplitEditor,openRecipePicker,showMenu,startGame,selectAt:(x,y)=>selectAt({x,y}),
  get sel(){return sel},tileOf};
requestAnimationFrame(frame);

})();
