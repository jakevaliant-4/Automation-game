// Regression suite: drives the real game in headless Chromium through the window.__T test hook.
// Usage: node tools/test.js            run everything
//        node tools/test.js pars       also print the outpost par / machine-count table
//        node tools/test.js <filter>   only tests whose name contains <filter>
// Every test returns {ok, info}. Exit code is 1 if anything fails. Takes ~15 s.
const {chromium,devices}=require('playwright');
const path=require('path');
const url='file://'+path.resolve(__dirname,'..','index.html');
const arg=process.argv[2]||'';

// Each test runs inside the page. `T` is window.__T. Keep them independent: start a fresh game each time.
const TESTS={
  // ---------- economy ----------
  'economy: empty stock cannot build, digging pays, refunds are full':()=>{
    T.startGame(()=>T.newLevel(0,false),true);const S=T.S;S.stock={};
    const ore=(()=>{for(let y=0;y<S.grid.length;y++)for(let x=0;x<S.grid[0].length;x++)if(S.grid[y][x].t==='iron'&&!S.grid[y][x].b)return {x,y};})();
    const before=T.place(ore.x,ore.y,'miner',0);
    T.drag={mode:'mine',p:ore,sx:0,sy:0,cx:0,cy:0,acc:0,t0:performance.now()-500};
    for(let i=0;i<40;i++)T.handStep(.1);T.drag=null;           // 4 s of digging = 8 ore
    const dug=S.stock.ironOre;
    const placed=T.place(ore.x,ore.y,'miner',0),after=S.stock.ironOre;
    T.remove(ore.x,ore.y);
    return {ok:!before&&dug===8&&placed&&after===2&&S.stock.ironOre===8,info:{before,dug,placed,after,refunded:S.stock.ironOre}};
  },
  'economy: building costs match BCOST and missing() names the shortfall':()=>{
    T.startGame(()=>T.newLevel(2,false),true);const S=T.S;S.stock={plate:4,wire:6};
    const m=T.missing(T.BCOST.assembler);
    return {ok:m&&m[0]==='plate'&&m[1]===6&&!T.canAfford(T.BCOST.assembler),info:m};
  },
  // ---------- production ----------
  'chain: drill -> smelter -> belt -> hub delivers plates':()=>{
    T.startGame(()=>T.newShift({seed:3,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    const y=S.hub.y+1,x=S.hub.x-4;S.grid[y][x].t='iron';
    T.place(x,y,'miner',0);T.place(x+1,y,'smelter',0);T.place(x+2,y,'belt',0);T.place(x+3,y,'belt',0);
    const e0=S.earned;for(let i=0;i<300;i++)T.step(.1);   // 30 s ≈ 15 plates at 30/min (count deliveries: order rewards also add plates)
    const got=S.earned-e0;return {ok:got>=12&&got<=16,info:{got}};
  },
  'chain: assembler takes three inputs from three sides':()=>{
    T.startGame(()=>T.newShift({seed:9,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    const st=(x,y,d,items)=>{T.setTool('storage');T.place(x,y,'storage',d);const b=S.grid[y][x].b;b.store=items||[];return b;};
    T.setRecipe('drone');T.setTool('assembler');T.place(5,14,'assembler',0);
    st(4,14,0,Array(6).fill('motor'));st(5,13,1,Array(6).fill('battery'));st(5,15,3,Array(6).fill('frame'));const out=st(6,14,0);
    for(let i=0;i<500;i++)T.step(.1);
    const made=out.store.filter(x=>x==='drone').length;return {ok:made>=5,info:{made}};
  },
  'chain: one mixed belt feeds a two-input assembler':()=>{
    T.startGame(()=>T.newShift({seed:11,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    T.setTool('storage');T.place(2,14,'storage',0);const m=S.grid[14][2].b;for(let i=0;i<12;i++)m.store.push('wire','glass');
    T.setTool('belt');T.place(3,14,'belt',0);T.place(4,14,'belt',0);
    T.setRecipe('battery');T.setTool('assembler');T.place(5,14,'assembler',0);
    T.setTool('storage');T.place(6,14,'storage',0);const o=S.grid[14][6].b;
    for(let i=0;i<900;i++)T.step(.1);
    const made=o.store.filter(x=>x==='battery').length;return {ok:made>=10,info:{made}};
  },
  'chain: tunnel fed from the side carries items under rock':()=>{
    T.startGame(()=>T.newShift({seed:7,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    S.grid[3][4].t=S.grid[3][5].t='rock';
    T.setTool('storage');T.place(3,2,'storage',1);const src=S.grid[2][3].b;src.store=Array(20).fill('plate');
    T.setTool('tunnel');T.place(3,3,'tunnel',0);T.place(6,3,'tunnel',0);T.relink();
    T.setTool('belt');T.place(7,3,'belt',0);T.setTool('storage');T.place(8,3,'storage',0);const sink=S.grid[3][8].b;
    for(let i=0;i<200;i++)T.step(.1);
    return {ok:sink.store.length===20,info:{left:src.store.length,sink:sink.store.length}};
  },
  'chain: splitter filters send each item out its own side':()=>{
    T.startGame(()=>T.newShift({seed:5,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    // sinks point back at the splitter's row ends so they hold what they get (storage releases out of its arrow)
    T.setTool('storage');T.place(1,3,'storage',0);const src=S.grid[3][1].b;for(let i=0;i<10;i++)src.store.push('plate','wire');
    T.setFilter([null,'wire',null,null]);T.setTool('splitter');T.place(2,3,'splitter',0);T.setFilter([null,null,null,null]);
    T.setTool('storage');T.place(3,3,'storage',1);T.place(2,4,'storage',1);
    for(let i=0;i<300;i++)T.step(.1);
    const right=S.grid[3][3].b.store,down=S.grid[4][2].b.store;
    return {ok:right.length===10&&right.every(x=>x==='plate')&&down.length===10&&down.every(x=>x==='wire'),info:{right:right.length,down:down.length}};
  },
  'chain: splitter side rules (only list, all but, off) route and survive save':()=>{
    T.startGame(()=>T.newShift({seed:5,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    T.setTool('storage');T.place(1,3,'storage',0);const src=S.grid[3][1].b;for(let i=0;i<8;i++)src.store.push('plate','wire','gear');
    // right: only plate+gear; down: all but plate; up: off
    T.setFilter([{m:'only',i:['plate','gear']},{m:'not',i:['plate']},null,'off']);T.setTool('splitter');T.place(2,3,'splitter',0);T.setFilter([null,null,null,null]);
    T.setTool('storage');T.place(3,3,'storage',1);T.place(2,4,'storage',1);T.place(2,2,'storage',3);
    for(let i=0;i<400;i++)T.step(.1);
    const right=S.grid[3][3].b.store,down=S.grid[4][2].b.store,up=S.grid[2][2].b.store;
    const sv=JSON.parse(JSON.stringify(T.serializeRun()));const sp=S.grid[3][2].b;
    const okRoute=right.length===16&&right.every(x=>x!=='wire')&&down.length===8&&down.every(x=>x==='wire')&&up.length===0;
    const okSave=JSON.stringify(sp.filters)===JSON.stringify([{m:'only',i:['plate','gear']},{m:'not',i:['plate']},null,'off']);
    return {ok:okRoute&&okSave,info:{right:right.length,down:down.length,up:up.length,f:sp.filters}};
  },
  'chain: titanium ore smelts at half speed and feeds a hull assembler':()=>{
    T.startGame(()=>T.newLevel(T.LEVELS.findIndex(L=>L.world===3),false),true);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    S.grid[2][1].t='titan';S.grid[3][1].t='titan';
    T.place(1,2,'miner',0);T.place(2,2,'smelter',1);T.place(1,3,'miner',0);T.place(2,3,'smelter',0);   // two titanium bars a cycle into one assembler
    T.setRecipe('hull');T.setTool('assembler');T.place(3,3,'assembler',0);const a=S.grid[3][3].b;a.inv.frame=4;
    T.setTool('storage');T.place(4,3,'storage',1);
    for(let i=0;i<400;i++){T.step(.1);a.inv.frame=Math.max(a.inv.frame,1);}
    const hulls=S.grid[3][4].b.store.filter(x=>x==='hull').length;
    return {ok:hulls>=5&&hulls<=12,info:{hulls}};
  },
  'belts: a side-fed belt curves, a straight one does not':()=>{
    T.startGame(()=>T.newShift({seed:13,W:12,H:18}),false);const S=T.S;T.setTool('belt');
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    T.place(2,5,'belt',0);T.place(3,5,'belt',1);T.place(3,6,'belt',1);
    const r={corner:T.beltCurve(S.grid[5][3].b),straight:T.beltCurve(S.grid[6][3].b),first:T.beltCurve(S.grid[5][2].b)};
    return {ok:r.corner===0&&r.straight===-1&&r.first===-1,info:r};
  },
  'belts: a drawn path points each tile at the next and builds on commit':()=>{
    T.startGame(()=>T.newShift({seed:14,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    const p=[{x:1,y:2},{x:2,y:2},{x:3,y:2},{x:3,y:3},{x:3,y:4}];
    T.beginOp();T.commitPath(p);T.endOp();
    const dirs=p.map(q=>S.grid[q.y][q.x].b&&S.grid[q.y][q.x].b.dir);
    T.undo();const gone=p.every(q=>!S.grid[q.y][q.x].b);
    return {ok:dirs.join()==='0,0,1,1,1'&&gone,info:{dirs,undoClears:gone}};
  },
  // ---------- editing ----------
  'undo: restores removed machines with their recipe':()=>{
    T.startGame(()=>T.newShift({seed:15,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    T.setRecipe('circuit');T.setTool('assembler');T.beginOp();T.place(2,2,'assembler',1);T.endOp();
    const stock=JSON.stringify(S.stock);
    T.beginOp();T.remove(2,2);T.endOp();T.undo();
    const b=S.grid[2][2].b;return {ok:b&&b.recipe==='circuit'&&b.dir===1&&JSON.stringify(S.stock)===stock,info:{b:b&&[b.type,b.recipe,b.dir]}};
  },
  'move: hold-and-drag moves a machine and keeps its settings':()=>{
    T.startGame(()=>T.newShift({seed:16,W:12,H:18}),false);const S=T.S;
    for(const r of S.grid)for(const c of r)if(!c.b)c.t='grass';
    T.setRecipe('gear');T.setTool('assembler');T.place(2,2,'assembler',3);const b=S.grid[2][2].b;
    T.beginOp();T.drag={mode:'move',b,from:{x:2,y:2},to:{x:5,y:6}};T.dropMove();
    const moved=S.grid[6][5].b===b&&!S.grid[2][2].b&&b.recipe==='gear'&&b.dir===3;
    T.undo();return {ok:moved&&S.grid[2][2].b&&S.grid[2][2].b.recipe==='gear',info:{moved}};
  },
  // ---------- saves ----------
  'saves: an outpost run survives serialize -> restore':()=>{
    T.startGame(()=>T.newLevel(3,false),true);const S=T.S;S.stock={ironOre:50,plate:40,wire:30};
    const ore=(()=>{for(let y=0;y<S.grid.length;y++)for(let x=0;x<S.grid[0].length;x++)if(S.grid[y][x].t==='iron'&&!S.grid[y][x].b)return {x,y};})();
    T.place(ore.x,ore.y,'miner',2);S.time=42;
    const r=JSON.parse(JSON.stringify(T.serializeRun()));T.restoreRun(r);
    const b=T.S.grid[ore.y][ore.x].b;
    return {ok:T.S.level===3&&T.S.time===42&&b&&b.type==='miner'&&b.dir===2&&T.S.stock.plate===40,info:{level:T.S.level,time:T.S.time}};
  },
  'saves: long haul round-trips through localStorage':()=>{
    localStorage.removeItem('throughput-lh');
    T.startGame(()=>T.newLongHaul(null),false);const S=T.S;S.stock.plate=77;S.res.add('splitter');S.time=99;T.lhSave();
    const d=T.lhLoad();T.startGame(()=>T.newLongHaul(d),false);
    const ok=T.S.stock.plate===77&&T.S.res.has('splitter')&&T.S.tools.includes('splitter');
    localStorage.removeItem('throughput-lh');return {ok,info:{plate:T.S.stock.plate}};
  },
  'saves: old outpost records count as cleared with one star':()=>{
    const keep=localStorage.getItem('throughput-camp');
    localStorage.setItem('throughput-camp',JSON.stringify({0:{t:10,c:10},1:{v:T.REC_V,t:1,c:1}}));
    const c=T.loadCamp(),s0=T.starsFor(0),s1=T.starsFor(1);
    if(keep==null)localStorage.removeItem('throughput-camp');else localStorage.setItem('throughput-camp',keep);
    return {ok:c[0].restored&&s0===1&&s1===3,info:{s0,s1}};
  },
  'campaign: winning stamps the record and the stars':()=>{
    const keep=localStorage.getItem('throughput-camp');localStorage.removeItem('throughput-camp');
    T.startGame(()=>T.newLevel(0,false),false);T.S.time=1;T.levelWin();
    const rec=T.loadCamp()[0],st=T.starsFor(0);UI.closeAll();
    if(keep==null)localStorage.removeItem('throughput-camp');else localStorage.setItem('throughput-camp',keep);
    return {ok:rec&&rec.v===T.REC_V&&rec.t===1&&st>=2,info:{rec,st}};
  },
  // ---------- campaign data ----------
  'campaign: every outpost has the ores and recipes its goals need, reachable from the hub':()=>{
    const bad=[];const ORE_OF={};for(const k in T.ORE)ORE_OF[T.ORE[k]]=k;
    const SMELT_IN={};for(const k in T.SMELT)SMELT_IN[T.SMELT[k].out]=k;
    const raw=(it,s,rec)=>{if(ORE_OF[it])s.add(it);else if(SMELT_IN[it])s.add(SMELT_IN[it]);else{rec.add(it);for(const k in T.RECIPES[it].in)raw(k,s,rec);}};
    for(let i=0;i<T.LEVELS.length;i++)for(const land of [false,true]){
      const L=T.LEVELS[i];T.startGame(()=>T.newLevel(i,land),true);const g=T.S.grid,H=g.length,W=g[0].length,S=T.S;
      // reach with tunnels: a tunnel jumps up to 4 tiles of rock
      const seen=new Set(),Q=[];for(let y=S.hub.y;y<S.hub.y+3;y++)for(let x=S.hub.x;x<S.hub.x+3;x++){Q.push([x,y]);seen.add(x+','+y);}
      while(Q.length){const [x,y]=Q.shift();for(let d=0;d<4;d++)for(let k=1;k<=5;k++){const nx=x+[1,0,-1,0][d]*k,ny=y+[0,1,0,-1][d]*k;if(nx<0||ny<0||nx>=W||ny>=H)break;
        if(g[ny][nx].t!=='rock'){if(!seen.has(nx+','+ny)){seen.add(nx+','+ny);Q.push([nx,ny]);}break;}}}
      const need=new Set(),rec=new Set();for(const q in L.quota)raw(q,need,rec);
      const miss=[...need].filter(o=>!g.some((r,y)=>r.some((c,x)=>c.t===ORE_OF[o]&&seen.has(x+','+y))));
      const noRec=[...rec].filter(k=>!L.recipes.includes(k));
      // bootstrap without tunnels: 2+ iron to dig, copper if the outpost needs wire for its first assembler/tunnel
      const seen2=new Set(),Q2=[];for(let y=S.hub.y;y<S.hub.y+3;y++)for(let x=S.hub.x;x<S.hub.x+3;x++){Q2.push([x,y]);seen2.add(x+','+y);}
      while(Q2.length){const [x,y]=Q2.shift();for(let d=0;d<4;d++){const nx=x+[1,0,-1,0][d],ny=y+[0,1,0,-1][d];if(nx<0||ny<0||nx>=W||ny>=H||seen2.has(nx+','+ny)||g[ny][nx].t==='rock')continue;seen2.add(nx+','+ny);Q2.push([nx,ny]);}}
      const n={iron:0,copper:0};g.forEach((r,y)=>r.forEach((c,x)=>{if(c.t in n&&seen2.has(x+','+y))n[c.t]++;}));
      const needCu=L.tools.some(t=>['assembler','tunnel','depot'].includes(t));
      const boot=n.iron>=2&&(!needCu||n.copper>=1);
      if(miss.length||noRec.length||!boot)bad.push(`${i+1} ${L.name} ${land?'L':'P'} ores:${miss} recipes:${noRec} boot:${boot}`);
    }
    return {ok:!bad.length,info:bad};
  },
  'campaign: goals only use tech unlocked by their world, and worlds tile the outpost list':()=>{
    const bad=[];let at=0;
    T.WORLDS.forEach((w,k)=>{if(w.from!==at)bad.push(`world ${k} starts at ${w.from}, expected ${at}`);at=w.to;
      for(let i=w.from;i<w.to;i++){const L=T.LEVELS[i];if(L.world!==k)bad.push(`${L.name} world ${L.world}`);
        for(const q in L.quota)if(T.RECIPES[q]&&!w.recipes.includes(q))bad.push(`${L.name} wants ${q}`);}});
    if(at!==T.LEVELS.length)bad.push('worlds end at '+at);
    return {ok:!bad.length,info:bad};
  },
  // ---------- screens ----------
  'screens: every sheet, modal and world map opens without errors':()=>{
    const errs=[];const tryit=(n,f)=>{try{f();}catch(e){errs.push(n+': '+e.message);}};
    T.startGame(()=>T.newLevel(5,false),true);
    tryit('book',T.openBook);tryit('goals',T.openGoals);tryit('pause',T.showPauseMenu);tryit('help',()=>T.showHelp());
    tryit('recipe',()=>T.openRecipePicker(null));tryit('split',()=>T.openSplitEditor(null));
    for(let i=0;i<T.LEVELS.length;i+=3)tryit('brief'+i,()=>T.showBrief(i));
    T.WORLDS.forEach((_,k)=>tryit('map'+k,()=>T.showLevels(k)));
    tryit('menu',T.showMenu);
    T.startGame(()=>T.newShift(),false);tryit('shift-book',T.openBook);tryit('shift-goals',T.openGoals);
    localStorage.removeItem('throughput-lh');T.startGame(()=>T.newLongHaul(null),false);tryit('lh-book',T.openBook);tryit('lh-goals',T.openGoals);
    UI.closeAll();T.showMenu();
    return {ok:!errs.length,info:errs};
  },
};

(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({...devices['iPhone 13']});const p=await ctx.newPage();
  const pageErrors=[];p.on('pageerror',e=>pageErrors.push(e.message));p.on('console',m=>{if(m.type()==='error')pageErrors.push(m.text());});
  await p.addInitScript(()=>{localStorage.clear();window.__richStock=true;}); // rich stock: tests build freely; economy tests reset it
  await p.goto(url);await p.waitForTimeout(400);
  let fails=0;
  for(const [name,fn] of Object.entries(TESTS)){
    if(arg&&arg!=='pars'&&!name.includes(arg))continue;
    let r;try{r=await p.evaluate(`(()=>{const T=window.__T;return (${fn.toString()})();})()`);}catch(e){r={ok:false,info:e.message.split('\n')[0]};}
    if(!r.ok)fails++;
    console.log(`${r.ok?'PASS':'FAIL'}  ${name}${r.ok?'':'\n      '+JSON.stringify(r.info)}`);
  }
  if(arg==='pars'){
    const rows=await p.evaluate(()=>__T.LEVELS.map((L,i)=>`${String(i+1).padStart(2)} ${L.name.padEnd(15)} ${JSON.stringify(L.quota).padEnd(44)} ${String(L.par.time).padStart(5)}s ${String(L.par.cost).padStart(5)} parts  ${String(L._m).padStart(3)} machines`));
    console.log('\n'+rows.join('\n'));
  }
  if(pageErrors.length){fails++;console.log('FAIL  page errors\n      '+pageErrors.join('\n      '));}
  console.log(fails?`\n${fails} failing`:'\nall passing');
  await b.close();process.exit(fails?1:0);
})();
