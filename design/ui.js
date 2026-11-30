/* =========================================================================
   Throughput UI kit — the only way screens build UI.
   window.UI: icon, sheet, modal, info, toast, itemPicker, stars, seg,
   sound, haptic, closeAll. Styles live in design/system.css.
   ========================================================================= */
(function(){
'use strict';

// ---- glyphs: 24-grid, 2px stroke, round joins, currentColor ----
const G={
  pick:'<path d="M3.5 8.5C7 4.5 13 3.5 17.5 6L14 8.5C11 7.5 7.5 7.5 3.5 8.5z" fill-opacity="1"/><path d="M10.5 7.5l9 13" stroke-width="2.6"/>',
  route:'<path d="M4 20c4-1 4-6 8-7s5-4 8-8" stroke-dasharray="2.5 3"/><path d="M18 2.5l3.5 2v4L18 10.5l-3.5-2v-4z" fill="currentColor"/>',
  timecard:'<path d="M6 3h9l3 3v15H6z"/><path d="M9 8h6M9 11.5h6M9 15h3"/><path d="M6 18.5h3" stroke-width="3"/>',
  manual:'<path d="M7 3h11v18H7z"/><path d="M4.5 6h4M4.5 10h4M4.5 14h4M4.5 18h4"/><path d="M11 8h4"/>',
  panel:'<rect x="4" y="4" width="16" height="16" rx="1.5"/><rect x="7.5" y="8" width="3" height="8" rx=".5" fill-opacity="1"/><rect x="13.5" y="8" width="3" height="8" rx=".5"/>',
  turn:'<path d="M5 12a7 7 0 1 0 2-4.9"/><path d="M4 3.5V8h4.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5" fill="currentColor" stroke="none"/>',
  card:'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 7h8M8 10.5h8"/><circle cx="9" cy="15" r="1" fill="currentColor"/><circle cx="12" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="17" r="1" fill="currentColor"/>',
  slot:'<path d="M4 12h12M12 7l5 5-5 5"/><path d="M20 5v14"/>',
  wrench:'<path d="M14.5 3.5a4.5 4.5 0 00-4.3 5.8L3.5 16v4.5H8l6.7-6.7a4.5 4.5 0 005.6-5.6L17 11.5l-3.5-1-1-3.5 3.3-3.3a4.5 4.5 0 00-1.3-.2z"/>',
  rewind:'<path d="M11 6l-7 6 7 6z"/><path d="M20 6l-7 6 7 6z"/>',
  ledger:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 3v18"/><path d="M12 8h4M12 12h4M12 16h4"/>',
  exit:'<path d="M13 4H5v16h8"/><path d="M10 12h10M16 8l4 4-4 4"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>',
  info:'<path d="M12 11v6"/><circle cx="12" cy="7" r="1.2" fill="currentColor" stroke="none"/>',
  pause:'<path d="M9 5v14M15 5v14"/>',
  play:'<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  book:'<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5A2.5 2.5 0 016.5 23H20v-5"/><path d="M9 8h7"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  chev:'<path d="M9 5l7 7-7 7"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  star:'<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill="currentColor" stroke-width="1.2"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pointer:'<path d="M5 3l14 7-6 2-2 6z" fill="currentColor" stroke-width="1.5"/>',
  trash:'<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"/>',
  move:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  sound:'<path d="M4 9.5h4l5-4.5v14l-5-4.5H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
  mute:'<path d="M4 9.5h4l5-4.5v14l-5-4.5H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
  motion:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  map:'<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  infinity:'<path d="M6.5 8.5C3.8 8.5 2.5 10.3 2.5 12s1.3 3.5 4 3.5c3.5 0 7.5-7 11-7 2.7 0 4 1.8 4 3.5s-1.3 3.5-4 3.5c-3.5 0-7.5-7-11-7z"/>',
  station:'<path d="M3 21V10l5-3v4l5-3v4l5-3v12z"/><path d="M7 21v-4h4v4"/><path d="M18 7V3"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 015 .9c0 1.7-2.5 2.2-2.5 3.8"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
  reset:'<path d="M5 20h14"/><path d="M8 20l6-13"/><circle cx="14.5" cy="6" r="2.6"/>',
  home:'<path d="M3 21V9l9-5 9 5v12"/><path d="M8 21v-7h8v7M8 17.5h8"/>',
  flag:'<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
  bolt:'<path d="M13 2L5 13h6l-1 9 8-11h-6z" fill="currentColor" stroke-width="1.2"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H4.5a3.5 3.5 0 003.5 4M16 6h3.5a3.5 3.5 0 01-3.5 4M12 13v4M8 21h8M9.5 17h5"/>',
  flask:'<path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 005.9 21h12.2a1.6 1.6 0 001.4-2.5L14 9V3"/><path d="M7.2 15h9.6"/>',
  target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  any:'<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2.5"/><path d="M12 8v8M8.5 10l7 4M15.5 10l-7 4"/>',
  plot:'<path d="M7 21V4"/><path d="M7 4h10l-2.5 3.5L17 11H7"/><path d="M4 21h7"/>',
  warn:'<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/>',
  jam:'<circle cx="12" cy="12" r="8.5"/><path d="M8 8l8 8"/>',
  rock:'<path d="M3.5 18l3-8 5-4 6 3 3 9z"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3" fill="currentColor"/>',
  settings:'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 7h8M8 12h8M8 17h8"/><rect x="9" y="5.5" width="3" height="3" fill-opacity="1"/><rect x="12" y="10.5" width="3" height="3" fill-opacity="1"/><rect x="10" y="15.5" width="3" height="3" fill-opacity="1"/>',
  crate:'<rect x="3.5" y="6" width="17" height="14" rx="1"/><path d="M3.5 10h17M8 6v14M16 6v14"/>',
  nut:'<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><circle cx="12" cy="12" r="3.2"/>',
  radio:'<rect x="4" y="8" width="16" height="13" rx="1.5"/><path d="M8 8l9-5"/><circle cx="9" cy="14.5" r="2.5"/><path d="M14 12.5h3M14 15h3M14 17.5h3"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor"/>',
};
function icon(name,cls){return `<svg class="${cls||'glyph'}" viewBox="0 0 24 24" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${(G[name]||'').replace(/fill="currentColor"/g,'fill="currentColor" fill-opacity="1"')}</svg>`;}
function h(html){const t=document.createElement('template');t.innerHTML=String(html).trim();return t.content.firstElementChild;}
function put(host,content){host.innerHTML='';if(content==null)return;if(typeof content==='string')host.innerHTML=content;else host.append(content);}
const raf2=fn=>requestAnimationFrame(()=>requestAnimationFrame(fn));
const reduced=()=>document.documentElement.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// ---- one surface at a time ----
let current=null,guardUntil=0;
// ignore the click that follows the tap which opened a surface
document.addEventListener('click',e=>{if(performance.now()<guardUntil&&e.target.closest('.sheet,.modal,.scrim'))(e.stopPropagation(),e.preventDefault());},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(pop){closeInfo();return;}if(current&&current.dismissable)current.close();}});
function claim(entry){if(current&&current!==entry)current.close(true);current=entry;guardUntil=performance.now()+280;closeInfo();}
function closeAll(){if(current)current.close(true);closeInfo();}

// ---- info popovers: any [data-info] button opens UI.info with registered html ----
const INFO=new Map();let infoN=0;
function infoBtn(html,label){const id='i'+(++infoN);INFO.set(id,html);return `<button class="info-dot" data-info="${id}" aria-label="${esc(label||'More info')}">?</button>`;}
let pop=null,popAnchor=null;
function closeInfo(){if(!pop)return;const p=pop;p.classList.remove('is-open');popAnchor&&popAnchor.classList.remove('is-open');pop=null;popAnchor=null;setTimeout(()=>p.remove(),200);}
function info(anchor,html){
  if(popAnchor===anchor){closeInfo();return;}
  closeInfo();
  const p=h(`<div class="popover" role="tooltip"><div class="popover__arrow"></div><div class="popover__c">${html}</div></div>`);
  document.body.append(p);pop=p;popAnchor=anchor;anchor.classList.add('is-open');
  const r=anchor.getBoundingClientRect(),pw=p.offsetWidth,ph=p.offsetHeight,vw=innerWidth;
  const below=r.top<ph+24;
  let left=Math.min(vw-pw-12,Math.max(12,r.left+r.width/2-pw/2));
  const top=below?r.bottom+10:r.top-ph-10;
  p.style.left=left+'px';p.style.top=top+'px';
  p.style.transformOrigin=`${r.left+r.width/2-left}px ${below?'0':'100%'}`;
  const a=p.querySelector('.popover__arrow');a.style.left=(r.left+r.width/2-left-6)+'px';a.style[below?'top':'bottom']='-5px';
  raf2(()=>p.classList.add('is-open'));
  sound('tick');
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-info]');
  if(b){e.preventDefault();e.stopPropagation();info(b,INFO.get(b.dataset.info)||'');return;}
  if(pop&&!e.target.closest('.popover'))closeInfo();
});
addEventListener('resize',closeInfo);

// ---- bottom sheet ----
function sheet(o){
  const scrim=h(`<div class="scrim${o.docked?' scrim--docked':''}"></div>`);
  const el=h(`<section class="sheet${o.size==='full'?' sheet--full':''}" role="dialog" aria-modal="true" aria-label="${esc(o.label||o.title||'')}">
    <div class="sheet__grab"></div>
    <div class="sheet__head">${o.iconSrc?`<img class="sheet__art" alt="" src="${o.iconSrc}">`:''}<div class="sheet__title"><div>${o.title||''}${o.sub?`<small>${o.sub}</small>`:''}</div></div>${o.info?infoBtn(o.info):''}
    ${o.dismissable===false?'':`<button class="icon-btn" data-close aria-label="Close">${icon('close')}</button>`}</div>
    <div class="sheet__body"></div>${o.foot?'<div class="sheet__foot"></div>':''}</section>`);
  const body=el.querySelector('.sheet__body'),foot=el.querySelector('.sheet__foot');
  put(body,o.body);if(foot)put(foot,o.foot);
  document.body.append(scrim,el);
  let closed=false;
  const entry={el,body,foot,dismissable:o.dismissable!==false,close(silent){
    if(closed)return;closed=true;if(current===entry)current=null;
    el.classList.add('is-closing');el.classList.remove('is-open');el.style.transform='';scrim.classList.remove('is-open');
    setTimeout(()=>{el.remove();scrim.remove();},320);
    if(!silent&&o.onClose)o.onClose();
  }};
  claim(entry);
  if(entry.dismissable){scrim.addEventListener('click',()=>entry.close());el.querySelector('[data-close]').addEventListener('click',()=>{sound('tick');entry.close();});}
  // drag down to dismiss
  const grip=[el.querySelector('.sheet__grab'),el.querySelector('.sheet__head')];
  let d=null;
  grip.forEach(g=>g.addEventListener('pointerdown',e=>{if(!entry.dismissable||e.target.closest('button')||matchMedia('(min-width:900px)').matches)return;d={y:e.clientY,t:performance.now(),dy:0};g.setPointerCapture(e.pointerId);el.classList.add('is-dragging');}));
  grip.forEach(g=>g.addEventListener('pointermove',e=>{if(!d)return;d.dy=Math.max(0,e.clientY-d.y);el.style.transform=`translate(-50%,${d.dy}px)`;scrim.style.opacity=String(1-Math.min(1,d.dy/el.offsetHeight));}));
  const up=()=>{if(!d)return;const v=d.dy/Math.max(1,performance.now()-d.t);el.classList.remove('is-dragging');scrim.style.opacity='';
    if(d.dy>el.offsetHeight*.3||(v>.5&&d.dy>30))entry.close();else el.style.transform='';d=null;};
  grip.forEach(g=>{g.addEventListener('pointerup',up);g.addEventListener('pointercancel',up);});
  raf2(()=>{el.classList.add('is-open');scrim.classList.add('is-open');});
  sound('open');
  return entry;
}

// ---- modal ----
function modal(o){
  const scrim=h('<div class="scrim scrim--modal"></div>');
  const el=h(`<section class="modal${o.stamp?' modal--stamped':''}"${o.tint?` style="background:${o.tint.g2};border-top-color:${o.tint.edge}"`:''} role="dialog" aria-modal="true" aria-label="${esc(o.title||'')}">
    ${o.hazard?'<div class="modal__tape"></div>':''}
    <div class="modal__head"><div>${o.title?`<h2 class="modal__title">${o.title}</h2>`:''}${o.sub?`<div class="modal__sub">${o.sub}</div>`:''}</div>${o.stamp?`<span class="stamp${o.stamp.tone?' stamp--'+o.stamp.tone:''}">${o.stamp.text}</span>`:''}</div>
    <div class="modal__body"></div><div class="modal__actions"></div></section>`);
  put(el.querySelector('.modal__body'),o.body||'');if(!o.body)el.querySelector('.modal__body').remove();
  const acts=el.querySelector('.modal__actions');
  let closed=false;
  const entry={el,dismissable:!!o.dismissable,close(silent){if(closed)return;closed=true;if(current===entry)current=null;
    el.classList.add('is-closing');el.classList.remove('is-open');scrim.classList.remove('is-open');setTimeout(()=>{el.remove();scrim.remove();},220);if(!silent&&o.onClose)o.onClose();}};
  (o.actions||[]).forEach(a=>{const b=h(`<button class="btn btn--${a.kind||'secondary'}"${a.disabled?' disabled':''}>${a.icon?icon(a.icon):''}<span>${a.label}</span></button>`);
    b.addEventListener('click',()=>{sound(a.kind==='primary'?'confirm':'tick');if(a.keep!==true)entry.close(true);a.onClick&&a.onClick();});acts.append(b);});
  if(!(o.actions||[]).length)acts.remove();
  document.body.append(scrim,el);
  claim(entry);
  if(o.dismissable)scrim.addEventListener('click',()=>entry.close());
  raf2(()=>{el.classList.add('is-open');scrim.classList.add('is-open');});
  return entry;
}

// ---- toast ----
let toastHost=null,toastEl=null,toastTimer=0;
function setToastTop(px){if(!toastHost){toastHost=h('<div class="toast-host" aria-live="polite"></div>');document.body.append(toastHost);}toastHost.style.top=px+'px';}
function toast(g,text,kind,ms){
  if(!toastHost)setToastTop(80);
  if(toastEl){const old=toastEl;old.classList.remove('is-open');setTimeout(()=>old.remove(),200);}
  const lead=!g?'':g.startsWith('data:')?`<img alt="" src="${g}">`:icon(g);
  const t=h(`<div class="toast${kind?' toast--'+kind:''}">${lead}<span>${text}</span></div>`);
  toastHost.append(t);toastEl=t;raf2(()=>t.classList.add('is-open'));
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.classList.remove('is-open');setTimeout(()=>t.remove(),220);if(toastEl===t)toastEl=null;},ms||2500);
}

// ---- item picker: categories with sticky headers, icon cells ----
// o: {items:[id], cats:[{id,name,color,items:[ids]}], icon(id), name(id), selected, any:{label}, locked:Set, inputs(id)->html, onPick(id|null)}
function itemPicker(o){
  const root=h('<div class="picker" role="listbox"></div>');
  const mk=(id,inner,locked)=>{
    const on=o.multi?o.selected.includes(id):o.selected===id; // multi: each cell toggles on its own
    const b=h(`<button class="cell${on?' is-selected':''}${locked?' is-locked':''}" role="option" aria-selected="${on}" ${locked?'disabled':''}>${inner}<span class="check">${icon('check')}</span>${locked?`<span class="lock">${icon('lock','glyph glyph--sm')}</span>`:''}</button>`);
    const set=(c,v)=>{c.classList.toggle('is-selected',v);c.setAttribute('aria-selected',String(v));};
    b.addEventListener('click',()=>{if(o.multi)set(b,!b.classList.contains('is-selected'));else{root.querySelectorAll('.cell').forEach(c=>set(c,false));set(b,true);}sound('tick');haptic(8);o.onPick&&o.onPick(id);});
    return b;
  };
  if(o.any){const g=h(`<div class="picker__group"><div class="picker__grid"></div></div>`);g.firstChild.append(mk(null,`${icon('any')}<span>${o.any.label||'Any'}</span>`));root.append(g);}
  for(const c of o.cats){
    const ids=c.items.filter(i=>o.items.includes(i));if(!ids.length)continue;
    const g=h(`<div class="picker__group"><div class="picker__head"><span>${c.name}</span></div><div class="picker__grid"></div></div>`);
    const grid=g.querySelector('.picker__grid');
    ids.forEach(id=>grid.append(mk(id,`<img alt="" src="${o.icon(id)}"><span>${o.name(id)}</span>${o.inputs?`<span class="ins">${o.inputs(id)}</span>`:''}`,o.locked&&o.locked.has(id))));
    root.append(g);
  }
  return root;
}

// ---- small builders ----
function stars(n,opt){opt=opt||{};return `<span class="stars${opt.lg?' stars--lg':''}${opt.animate&&!reduced()?' stars--anim':''}" aria-label="${n} of 3 stars">${[0,1,2].map(k=>`<span ${opt.animate?`style="display:inline-block;animation-delay:${250+k*180}ms"`:''} class="${k<n?'':'off'}">${icon('star')}</span>`).join('')}</span>`;}
function seg(opts,active,onChange){
  const el=h(`<div class="seg" role="tablist"><span class="seg__thumb"></span>${opts.map(o=>`<button class="seg__btn${o.id===active?' is-active':''}" role="tab" data-id="${o.id}">${o.label}</button>`).join('')}</div>`);
  const thumb=el.querySelector('.seg__thumb');
  const place=()=>{const a=el.querySelector('.seg__btn.is-active');if(a){thumb.style.left=a.offsetLeft+'px';thumb.style.width=a.offsetWidth+'px';}};
  el.querySelectorAll('.seg__btn').forEach(b=>b.addEventListener('click',()=>{el.querySelectorAll('.seg__btn').forEach(x=>x.classList.toggle('is-active',x===b));place();sound('tick');onChange(b.dataset.id);}));
  requestAnimationFrame(place);new ResizeObserver(place).observe(el);
  return el;
}

// ---- sound (WebAudio, tiny synthesized cues) + haptics ----
let ac=null,bus=null,noiseBuf=null,muted=false,machinesOn=true,lastDeliver=0;
try{muted=localStorage.getItem('throughput-mute')==='1';machinesOn=localStorage.getItem('throughput-msfx')!=='0';}catch(e){}
function initAudio(){
  try{ac=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-18;comp.knee.value=12;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.2;
  bus=ac.createGain();bus.gain.value=.9;bus.connect(comp).connect(ac.destination);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*1.5,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
}
addEventListener('pointerdown',()=>{if(!ac)initAudio();else if(ac.state==='suspended')ac.resume();},{capture:true});
const jit=(v,k)=>v*(1+(Math.random()*2-1)*(k||.06)); // small pitch variation so repeats don't drone
function tone(f1,f2,dur,type,gain,delay){
  const t=ac.currentTime+(delay||0),o=ac.createOscillator(),g=ac.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f1,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g).connect(bus);o.start(t);o.stop(t+dur+0.02);
}
// filtered noise burst: hiss, crunch, whoosh
function noise(dur,ftype,f1,f2,q,gain,delay){
  const t=ac.currentTime+(delay||0),s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noiseBuf;s.loop=true;f.type=ftype;f.Q.value=q||1;f.frequency.setValueAtTime(f1,t);if(f2)f.frequency.exponentialRampToValueAtTime(f2,t+dur);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+Math.min(.02,dur*.3));g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  s.connect(f).connect(g).connect(bus);s.start(t,Math.random());s.stop(t+dur+.02);
}
// metal ring: two detuned partials, quick decay
function clang(f,gain,delay){tone(f,f*.995,.32,'sine',gain,delay);tone(f*2.76,null,.16,'sine',gain*.45,delay);tone(f*5.4,null,.06,'sine',gain*.2,delay);}
// ---- ambience: factory hum + belt rattle; level follows how busy the factory is ----
let amb=null;
function ambient(work,belts){
  if(!ac||ac.state!=='running')return;
  const on=!muted&&machinesOn;
  if(!amb){if(!on||(!work&&!belts))return;
    const hum=ac.createGain();hum.gain.value=0.0001;hum.connect(bus);
    const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=240;lp.Q.value=.7;lp.connect(hum);
    const o1=ac.createOscillator(),o2=ac.createOscillator();o1.type='sawtooth';o2.type='sawtooth';o1.frequency.value=55;o2.frequency.value=82.6;
    const lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=.23;lg.gain.value=40;lfo.connect(lg).connect(lp.frequency);
    o1.connect(lp);o2.connect(lp);o1.start();o2.start();lfo.start();
    const rat=ac.createGain();rat.gain.value=0.0001;rat.connect(bus);
    const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1100;bp.Q.value=.9;bp.connect(rat);
    const ns=ac.createBufferSource();ns.buffer=noiseBuf;ns.loop=true;
    const am=ac.createGain();am.gain.value=.5;const tick=ac.createOscillator(),tg=ac.createGain();tick.type='square';tick.frequency.value=9;tg.gain.value=.5;tick.connect(tg).connect(am.gain);
    ns.connect(am).connect(bp);ns.start();tick.start();
    amb={hum,rat};}
  const t=ac.currentTime;
  amb.hum.gain.setTargetAtTime(on?Math.max(0.0001,.007*work):0.0001,t,.8);
  amb.rat.gain.setTargetAtTime(on?Math.max(0.0001,.003*belts):0.0001,t,.8);
}
function setMachineSounds(v){machinesOn=v;try{localStorage.setItem('throughput-msfx',v?'1':'0');}catch(e){}if(!v)ambient(0,0);}
function sound(name){
  if(muted||!ac||ac.state!=='running')return;
  switch(name){
    case 'tick':tone(1400,null,.035,'sine',.025);break;
    case 'open':tone(520,780,.09,'sine',.03);break;
    case 'confirm':tone(660,null,.06,'sine',.04);tone(990,null,.08,'sine',.035,.05);break;
    case 'place':tone(210,95,.09,'triangle',.09);tone(1800,null,.02,'square',.012);break;
    case 'remove':tone(340,160,.08,'triangle',.06);break;
    case 'bad':tone(140,110,.13,'square',.025);break;
    case 'deliver':{const n=performance.now();if(n-lastDeliver<90)return;lastDeliver=n;tone(1250,1500,.05,'sine',.018);break;}
    case 'reward':tone(1320,null,.05,'sine',.04);tone(1760,null,.09,'sine',.035,.05);break;
    case 'win':[523,659,784,1047].forEach((f,i)=>tone(f,null,.22,'triangle',.05,i*.09));break;
    case 'fail':tone(330,220,.35,'triangle',.05);break;
    // ---- factory ----
    // machine cues are deliberately quiet: texture under the UI sounds, never on top of them
    case 'drill':if(!machinesOn)return;tone(jit(95),55,.08,'triangle',.02);noise(.05,'bandpass',jit(900,.15),600,2,.008);break;
    case 'smelt':if(!machinesOn)return;noise(.22,'lowpass',300,jit(900,.1),.7,.012);break;
    case 'craft':if(!machinesOn)return;tone(jit(130),70,.07,'triangle',.025);tone(jit(1500,.08),null,.012,'sine',.006,.02);break;
    case 'stamp':if(!machinesOn)return;tone(70,45,.12,'triangle',.035);clang(jit(410,.04),.009,.01);break;
    case 'lab':if(!machinesOn)return;[0,.08].forEach((d,i)=>tone(jit(520+i*170,.1),jit(800+i*200,.1),.05,'sine',.008,d));break;
    case 'dig':noise(.07,'bandpass',jit(650,.2),300,1.4,.03);tone(jit(120,.1),70,.06,'triangle',.025);break;
    case 'rotate':tone(900,1150,.05,'square',.012);tone(260,null,.04,'triangle',.03,.01);break; // a ratchet click, distinct from a tap so a stray R is noticed
    case 'lift':tone(300,620,.1,'sine',.025);break;
    case 'drop':tone(180,80,.09,'triangle',.05);break;
    case 'path':{const n=Math.min(6,arguments[1]||1);for(let i=0;i<n;i++)tone(jit(1500-i*50,.04),null,.014,'sine',.008,i*.035);tone(200,95,.08,'triangle',.05,n*.035);break;}
    case 'pack':if(!machinesOn)return;tone(880,1320,.07,'sine',.01);tone(1320,null,.08,'sine',.008,.06);break;
  }
}
function setMuted(m){muted=m;if(m)ambient(0,0);try{localStorage.setItem('throughput-mute',m?'1':'0');}catch(e){}}
function haptic(ms){try{navigator.vibrate&&navigator.vibrate(ms||10);}catch(e){}}
function setReduceMotion(on){document.documentElement.classList.toggle('reduce-motion',on);try{localStorage.setItem('throughput-rm',on?'1':'0');}catch(e){}}
try{if(localStorage.getItem('throughput-rm')==='1')document.documentElement.classList.add('reduce-motion');}catch(e){}

window.UI={icon,h,put,sheet,modal,info,infoBtn,closeInfo,toast,setToastTop,itemPicker,stars,seg,sound,haptic,closeAll,reduced,
  setMuted,get muted(){return muted;},ambient,setMachineSounds,get machineSounds(){return machinesOn;},setReduceMotion,get current(){return current;},esc};
})();
