// Anti-slop scanner: flags the tells listed in design/ANTI-SLOP.md.
// Usage: node tools/slop.js          static scan + live scan of every screen (phone size)
//        node tools/slop.js static   static scan only (no browser)
// Exit code 1 if any FAIL. WARNs are for review: fix them or note why they stay.
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const css=read('design/system.css'),ui=read('design/ui.js'),game=read('game.js'),html=read('index.html');
const out=[];const add=(lvl,rule,where,what)=>out.push({lvl,rule,where,what});

// ---------- strings the player can see: string/template literals with comments stripped ----------
const stripComments=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"`\\])\/\/[^\n]*/g,'$1');
function uiStrings(src){
  const s=stripComments(src),res=[];const re=/'([^'\\\n]*(?:\\.[^'\\\n]*)*)'|"([^"\\\n]*(?:\\.[^"\\\n]*)*)"|`([^`\\]*(?:\\.[^`\\]*)*)`/g;let m;
  while((m=re.exec(s)))res.push(m[1]??m[2]??m[3]);
  // keep only text: drop tags, attributes, ${...}
  return res.map(t=>t.replace(/\$\{[^}]*\}/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()).filter(t=>/[A-Za-z]{2}/.test(t)||/[★✓✔✕→⚡▶✨·—]/.test(t));
}
const strs=[...uiStrings(game).map(t=>['game.js',t]),...uiStrings(ui).map(t=>['ui.js',t]),...uiStrings(html).map(t=>['index.html',t]),
  ...html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').split(/<[^>]+>/).map(t=>t.trim()).filter(Boolean).map(t=>['index.html',t])];

// ---------- typography ----------
const BAD_FONTS=['Inter','Roboto','Arial','Open Sans','Lato','Poppins','Plus Jakarta Sans','Geist','Space Grotesk','Fraunces','Instrument Serif','system-ui','Helvetica'];
for(const [f,src] of [['system.css',css],['index.html',html],['game.js',game]]){
  for(const m of src.matchAll(/font-family\s*:\s*([^;}\n]+)|family=([A-Za-z+]+)|FONT_[A-Z]+\s*=\s*'([^']+)'/g)){
    const v=(m[1]||m[2]||m[3]||'').replace(/\+/g,' ');
    for(const b of BAD_FONTS)if(new RegExp(`(^|[\\s"',])${b}([\\s"',:;]|$)`).test(v)&&!/var\(/.test(v.split(',')[0]))add('FAIL','default typeface',f,`${b} in "${v.trim().slice(0,60)}"`);
  }
}
const cssRules=[...stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m=>({sel:m[1].trim(),body:m[2]}));
const UPPER_OK=/\.(logo|stamp)\b/; // tracked capitals only on the logo and in-world stencils (inspection stamp)
for(const r of cssRules){
  const ls=/letter-spacing\s*:\s*\.?(\d*\.?\d+)em/.exec(r.body);
  if(/text-transform\s*:\s*uppercase/.test(r.body)&&ls&&parseFloat('0'+(ls[0].match(/:\s*(\.?[\d.]+)/)[1]))>=.05&&!UPPER_OK.test(r.sel))add('FAIL','tracked all-caps label',r.sel,r.body.match(/letter-spacing[^;]*/)[0]);
  if(/background-clip\s*:\s*text/.test(r.body))add('FAIL','gradient text',r.sel,'background-clip:text');
}
// ---------- colour ----------
for(const h of ['6366f1','8b5cf6','7c3aed','a855f7','4f46e5','818cf8','c084fc'])for(const [f,src] of [['system.css',css],['game.js',game]])if(new RegExp('#'+h,'i').test(src))add('FAIL','AI purple/indigo',f,'#'+h);
for(const r of cssRules){
  for(const m of r.body.matchAll(/(?:^|;)\s*(?:box-shadow|text-shadow)\s*:\s*([^;]+)/g))for(const part of m[1].split(/,(?![^(]*\))/)){
    const n=part.trim().split(/\s+/);if(/^0(px)?$/.test(n[0])&&/^0(px)?$/.test(n[1])&&!/inset/.test(part)&&/(rgba?\((?!0,0,0)|#(?!000))/i.test(part)&&parseFloat(n[2])>2)add('WARN','coloured glow',r.sel,part.trim());
  }
  if(/radial-gradient/.test(r.body)&&!/(dot|grid)/.test(r.sel))add('WARN','radial halo',r.sel,'radial-gradient');
}
// ---------- surfaces ----------
for(const r of cssRules){
  if(/backdrop-filter/.test(r.body))add('WARN','glassmorphism',r.sel,'backdrop-filter');
  const bl=/border-(?:left|inline-start)\s*:\s*(\d+)px/.exec(r.body);if(bl&&+bl[1]>=2&&!/\.sheet\b/.test(r.sel)&&!/border:[^;]*transparent/.test(r.body))add('FAIL','coloured edge bar',r.sel,bl[0]); // a docked drawer's edge is not a card stripe
  for(const m of r.body.matchAll(/border-radius\s*:\s*([^;]+)/g))for(const v of m[1].split(/\s+/)){const n=parseFloat(v);if(/px$/.test(v)&&n>=24&&n<999)add('WARN','giant radius',r.sel,v);}
  for(const m of r.body.matchAll(/box-shadow\s*:\s*([^;]+)/g)){const n=m[1].trim().split(/\s+/);if(parseFloat(n[2])>=40)add('WARN','giant shadow',r.sel,m[1].trim());}
  if(/transition\s*:\s*all/.test(r.body))add('WARN','transition: all',r.sel,'');
}
const radii=new Set();for(const r of cssRules)for(const m of r.body.matchAll(/border-radius\s*:\s*([^;]+)/g))radii.add(m[1].trim());
// ---------- contrast: text tokens on every surface (AA = 4.5) ----------
const tok={};for(const m of css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g))tok[m[1]]=m[2];
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
for(const t of ['text-1','text-2','accent','good','bad','warn','info'])for(const sf of ['bg-0','surface-1','surface-2','surface-3','surface-4'])
  if(tok[t]&&tok[sf]){const r=cr(tok[t],tok[sf]);if(r<4.5)add(t==='text-2'||t==='text-1'?'FAIL':'WARN','low contrast',`--${t} on --${sf}`,r.toFixed(2)+':1');}
// ---------- motion ----------
for(const m of (css+ui).matchAll(/cubic-bezier\(([^)]+)\)/g)){const [,y1,,y2]=m[1].split(',').map(Number);if(y1<0||y1>1||y2<0||y2>1)add('FAIL','bounce/elastic easing','css/ui',m[0]);}
// ---------- copy ----------
const HYPE=/\b(elevate|seamless|supercharge|unleash|empower|revolutioni[sz]e|streamline|effortless|cutting-edge|next-level|game-changer|world-class|unlock the power|harness the power|delve)\b/i;
const GENERIC=/\b(welcome to|get started|learn more|let's go|great job|click here)\b/i;
const EMOJI=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
const STANDIN=/[★✓✔✕✖→⚡▶✨☆]/;
const seen=new Set();
for(const [f,t] of strs){const k=f+t;if(seen.has(k))continue;seen.add(k);
  if(HYPE.test(t))add('FAIL','hype word',f,t.slice(0,70));
  if(GENERIC.test(t))add('FAIL','generic copy',f,t.slice(0,70));
  if(EMOJI.test(t.replace(STANDIN,'')))add('FAIL','emoji',f,t.slice(0,70));
  if(STANDIN.test(t))add('FAIL','unicode stand-in glyph',f,t.slice(0,70));
  if(/ · /.test(t))add('FAIL','middle-dot meta string',f,t.slice(0,70));
  if(/—/.test(t))add('WARN','em dash in UI copy',f,t.slice(0,70));
  if(/^Not [^.]+\. /.test(t)||/\. No [a-z]+\.$/.test(t))add('WARN','rebuttal tagline',f,t.slice(0,70));
}

(async()=>{
  if(process.argv[2]!=='static'){
    const {chromium,devices}=require('playwright');
    const b=await chromium.launch();
    const screens=require('./shoot.js').SCREENS;
    for(const [name,fn] of screens){
      const ctx=await b.newContext({...devices['iPhone 13']});const p=await ctx.newPage();await p.addInitScript(()=>{window.__richStock=true;});
      await p.goto('file://'+path.join(root,'index.html'));await p.waitForTimeout(400);try{await fn(p);}catch(e){}await p.waitForTimeout(600);
      const r=await p.evaluate(()=>{
        const vis=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;const s=getComputedStyle(e);if(s.visibility==='hidden'||+s.opacity===0)return false;
          return !e.closest('.screen:not(.is-open),.sheet:not(.is-open),.modal:not(.is-open),.ctx:not(.is-open)');};
        const top=document.querySelector('.modal.is-open,.sheet.is-open,.screen.is-open')||document.body;
        const sizes=new Set(),upper=[];let prim=0;
        for(const e of top.querySelectorAll('*')){if(!vis(e))continue;const s=getComputedStyle(e);
          if([...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())){sizes.add(s.fontSize);
            if(s.textTransform==='uppercase'&&parseFloat(s.letterSpacing)>=.6&&!e.closest('.logo,.stamp'))upper.push(e.textContent.trim().slice(0,20));}
          if(e.matches('.btn--primary'))prim++;}
        return {sizes:[...sizes],upper,prim};
      });
      if(r.sizes.length>6)add('WARN','too many type sizes',name,r.sizes.length+' sizes: '+r.sizes.join(' '));
      if(r.upper.length)add('FAIL','tracked all-caps label',name,r.upper.join(', '));
      if(r.prim>1)add('FAIL','two primary buttons',name,r.prim+' visible');
      await ctx.close();
    }
    await b.close();
  }
  const fails=out.filter(o=>o.lvl==='FAIL').length,warns=out.length-fails;
  for(const o of out.sort((a,b)=>a.lvl<b.lvl?-1:1))console.log(`${o.lvl}  ${o.rule.padEnd(24)} ${o.where.padEnd(18)} ${o.what}`);
  console.log(`\nradius values in use: ${[...radii].join(' | ')}`);
  console.log(`\n${fails} fail, ${warns} warn`);process.exit(fails?1:0);
})();
