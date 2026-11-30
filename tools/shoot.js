// Design verification: screenshot every screen at phone + desktop sizes and lint the layout.
// Usage: node tools/shoot.js <outDir> [filter]
// See .claude/skills/throughput-design/SKILL.md §9.
const {chromium,devices}=require('playwright');
const path=require('path');
const out=process.argv[2]||'shots';const only=process.argv[3]||'';
const url='file://'+path.resolve(__dirname,'..','index.html');


const SCREENS=[
  ['menu',async p=>{}],
  ['map',async p=>{await p.evaluate(()=>{localStorage.setItem('throughput-camp',JSON.stringify({0:{t:15,c:40},1:{t:40,c:80},2:{t:30,c:200}}));__T.showLevels();});}],
  ...[1,2,3].map(w=>['map-w'+(w+1),async p=>{await p.evaluate(w=>{const c={};__T.LEVELS.forEach((_,i)=>c[i]={v:__T.REC_V,t:1e4,c:1e4});localStorage.setItem('throughput-camp',JSON.stringify(c));localStorage.setItem('throughput-worlds','[1,2,3,4,5]');if(w<__T.WORLDS.length)__T.showLevels(w);},w);}]),
  ['world-intro',async p=>{await p.evaluate(()=>{const c={};__T.LEVELS.forEach((_,i)=>c[i]={v:__T.REC_V,t:1e4,c:1e4});localStorage.setItem('throughput-camp',JSON.stringify(c));localStorage.removeItem('throughput-worlds');__T.showLevels(1);});}],
  ['play-big',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(__T.LEVELS.length-1),true);});}],
  ['brief',async p=>{await p.evaluate(()=>__T.showBrief(5));}],
  ['play',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);});}],
  ['tool-asm',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);__T.setTool('assembler');});}],
  ['select',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);const S=__T.S;const x0=S.hub.x-3,y0=S.hub.y+1;
    for(let x=x0;x<x0+3;x++){S.grid[y0][x].t='grass';}__T.setRecipe('circuit');__T.place(x0+1,y0,'assembler',0);__T.place(x0,y0,'belt',0);__T.setTool('inspect');__T.selectAt(x0+1,y0);});}],
  ['recipe',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);__T.openRecipePicker(null);});}],
  ['splitter',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);const S=__T.S;
    const x0=S.hub.x-3,y0=S.hub.y+1;for(let y=y0-1;y<y0+2;y++)for(let x=x0;x<x0+3;x++){S.grid[y][x].t='grass';}
    __T.place(x0,y0,'belt',0);__T.place(x0+1,y0,'splitter',0);__T.setRecipe('gear');__T.place(x0+2,y0,'assembler',0);__T.place(x0+1,y0-1,'belt',3);
    const b=S.grid[y0][x0+1].b;b.filters=[{m:'only',i:['gear','plate']},'off',null,{m:'not',i:['wire']}];__T.openSplitEditor(b);document.querySelectorAll('.side-slot')[0].click();});
    await p.waitForTimeout(400);const s=await p.$('.side-slot');if(s)await s.click();}],
  ['rates',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);__T.openBook();});}],
  ['goals',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);__T.openGoals();});}],
  ['pause',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);__T.showPauseMenu();});}],
  ['help',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);__T.showHelp();});}],
  ['win',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(0),false);__T.S.time=17;__T.levelWin();});}],
  ['shift',async p=>{await p.evaluate(()=>{__T.startGame(__T.newShift,false);for(let i=0;i<40;i++)__T.step(.05);});}],
  ['shop',async p=>{await p.evaluate(()=>{__T.startGame(__T.newShift,false);__T.openBook();});}],
  ['gameover',async p=>{await p.evaluate(()=>{__T.startGame(__T.newShift,false);__T.S.completed=4;__T.gameOver();});}],
  ['lh-intro',async p=>{await p.evaluate(()=>{localStorage.removeItem('throughput-lh');__T.startLongHaul();});}],
  ['lh',async p=>{await p.evaluate(()=>{localStorage.removeItem('throughput-lh');__T.startGame(()=>__T.newLongHaul(null),false);});}],
  ['lh-research',async p=>{await p.evaluate(()=>{localStorage.removeItem('throughput-lh');__T.startGame(()=>__T.newLongHaul(null),false);__T.openBook();});}],
  ['lh-claim',async p=>{await p.evaluate(()=>{localStorage.removeItem('throughput-lh');__T.startGame(()=>__T.newLongHaul(null),false);__T.claimPlot(31,20);});}],
  ['lh-tree',async p=>{await p.evaluate(()=>{localStorage.removeItem('throughput-lh');__T.startGame(()=>__T.newLongHaul(null),false);const S=__T.S;S.res.add('splitter');S.res.add('quartz');S.resActive={id:'assembler',got:{plate:12}};__T.openBook();});}],
  ['planner',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(5),true);__T.openBook();});}],
  ['goals-tree',async p=>{await p.evaluate(()=>{__T.startGame(()=>__T.newLevel(6),true);__T.openGoals();});}],
];

const LINT=()=>{
  const issues=[];const vw=innerWidth,vh=innerHeight;
  if(document.documentElement.scrollWidth>vw+1)issues.push(`page scrolls sideways (${document.documentElement.scrollWidth}>${vw})`);
  const vis=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return null;const s=getComputedStyle(e);if(s.visibility==='hidden'||+s.opacity===0)return null;
    if(e.closest('.screen:not(.is-open),.sheet:not(.is-open),.modal:not(.is-open)'))return null;return r;};
  for(const e of document.querySelectorAll('button,[role=button]')){
    if(e.classList.contains('info-dot')||e.classList.contains('status-pill--btn')||e.closest('svg')||e.closest('.dock__scroll,.goals'))continue;const r=vis(e);if(!r)continue;
    if(Math.min(r.width,r.height)<40)issues.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${(e.getAttribute('aria-label')||e.textContent).trim().slice(0,24)}`);
    if(r.right>vw+1||r.left<-1)issues.push(`button off-screen: ${(e.getAttribute('aria-label')||e.textContent).trim().slice(0,24)}`);
  }
  for(const e of document.querySelectorAll('.chip,.btn,.row__label,.tray__name,.mode__txt,.goal,.cell span,.stat-tile .v,.stat-tile .k,.sheet__title,.modal__title,.pill')){
    const r=vis(e);if(!r)continue;if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!=='visible')issues.push(`clipped text: "${e.textContent.trim().slice(0,30)}"`);
  }
  for(const e of document.querySelectorAll('.sheet.is-open,.modal.is-open')){const r=e.getBoundingClientRect();if(r.top<0||r.bottom>vh+1)issues.push(`surface exceeds viewport (${Math.round(r.top)}..${Math.round(r.bottom)} of ${vh})`);
    const b=e.querySelector('.sheet__body');if(b&&b.scrollHeight>b.clientHeight+2)issues.push(`(info) sheet body scrolls (${b.scrollHeight}/${b.clientHeight})`);}
  const c=document.getElementById('c');if(c&&!document.querySelector('.screen.is-open')){const r=c.getBoundingClientRect();issues.push(`(info) map ${Math.round(r.width)}x${Math.round(r.height)} = ${Math.round(r.width*r.height/(vw*vh)*100)}% of screen`);}
  return issues;
};

module.exports={SCREENS};
if(require.main===module)(async()=>{
  require('fs').mkdirSync(out,{recursive:true});
  const b=await chromium.launch();
  for(const [dev,opts] of [['ph',devices['iPhone 13']],['dt',{viewport:{width:1360,height:900}}]]){
    for(const [name,fn] of SCREENS){
      if(only&&!name.includes(only))continue;
      const ctx=await b.newContext(opts);const p=await ctx.newPage();await p.addInitScript(()=>{window.__richStock=true;});const errs=[];p.on('pageerror',e=>errs.push(e.message));
      await p.goto(url);await p.waitForTimeout(500);
      try{await fn(p);}catch(e){errs.push('setup: '+e.message);}
      await p.waitForTimeout(700);
      await p.screenshot({path:`${out}/${dev}-${name}.png`});
      const issues=await p.evaluate(LINT);
      console.log(`${dev}-${name}: ${errs.length?'ERRORS '+errs.join(' | ')+' ; ':''}${issues.length?issues.join(' ; '):'ok'}`);
      await ctx.close();
    }
  }
  await b.close();
})();
