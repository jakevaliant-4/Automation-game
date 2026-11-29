/* =========================================================================
   Throughput UI kit — the only way screens build UI.
   window.UI: icon, sheet, modal, info, toast, itemPicker, stars, seg,
   tweenNumber, sound, haptic, closeAll. Styles live in design/system.css.
   ========================================================================= */
(function(){
'use strict';

// ---- glyphs: 24-grid, 2px stroke, round joins, currentColor ----
const G={
  pick:'<path d="M4.5 9.5C8 5.5 16 5.5 19.5 9.5"/><path d="M12 7v13.5"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>',
  rotate:'<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>',
  info:'<path d="M12 11v6"/><circle cx="12" cy="7" r="1.2" fill="currentColor" stroke="none"/>',
  pause:'<path d="M9 5v14M15 5v14"/>',
  play:'<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  menu:'<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>',
  book:'<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5A2.5 2.5 0 016.5 23H20v-5"/><path d="M9 8h7"/>',
  speed:'<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z" fill="currentColor" stroke-width="1.5"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  chev:'<path d="M9 5l7 7-7 7"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  star:'<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill="currentColor" stroke-width="1.2"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  coin:'<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.5-1-1.6-1.6-2.8-1.6-1.6 0-2.8.9-2.8 2.1 0 2.9 5.8 1.5 5.8 4.5 0 1.2-1.3 2.2-3 2.2-1.3 0-2.5-.6-3-1.7M12 6v1.6M12 16.4V18"/>',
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
  reset:'<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v5h5"/>',
  home:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  flag:'<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
  bolt:'<path d="M13 2L5 13h6l-1 9 8-11h-6z" fill="currentColor" stroke-width="1.2"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H4.5a3.5 3.5 0 003.5 4M16 6h3.5a3.5 3.5 0 01-3.5 4M12 13v4M8 21h8M9.5 17h5"/>',
  cart:'<path d="M3 4h2.5l2.2 11h10.6L20.5 7H7"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
  flask:'<path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 005.9 21h12.2a1.6 1.6 0 001.4-2.5L14 9V3"/><path d="M7.2 15h9.6"/>',
  arrowUp:'<path d="M12 19V5M6 11l6-6 6 6"/>',
  target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  any:'<circle cx="12" cy="12" r="8.5" stroke-dasharray="3 3"/><path d="M8.5 12h7M12 8.5v7"/>',
  plot:'<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 3"/><path d="M12 9v6M9 12h6"/>',
  warn:'<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/>',
  jam:'<circle cx="12" cy="12" r="8.5"/><path d="M8 8l8 8"/>',
  rock:'<path d="M3.5 18l3-8 5-4 6 3 3 9z"/>',
  sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="currentColor" stroke-width="1"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor" stroke-width="1"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4L5.3 5.3"/>',
};
function icon(name,cls){return `<svg class="${cls||'glyph'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G[name]||''}</svg>`;}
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
function infoBtn(html,label){const id='i'+(++infoN);INFO.set(id,html);return `<button class="info-dot" data-info="${id}" aria-label="${esc(label||'More info')}">${icon('info')}</button>`;}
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
  const scrim=h('<div class="scrim"></div>');
  const el=h(`<section class="sheet${o.size==='full'?' sheet--full':''}" role="dialog" aria-modal="true" aria-label="${esc(o.label||o.title||'')}">
    <div class="sheet__grab"></div>
    <div class="sheet__head">${o.iconSrc?`<div class="sheet__icon"><img alt="" src="${o.iconSrc}"></div>`:''}<div class="sheet__title"><div>${o.title||''}${o.sub?`<small>${o.sub}</small>`:''}</div>${o.info?infoBtn(o.info):''}</div>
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
  grip.forEach(g=>g.addEventListener('pointerdown',e=>{if(!entry.dismissable||e.target.closest('button'))return;d={y:e.clientY,t:performance.now(),dy:0};g.setPointerCapture(e.pointerId);el.classList.add('is-dragging');}));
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
  const el=h(`<section class="modal" role="dialog" aria-modal="true" aria-label="${esc(o.title||'')}">
    ${o.icon?`<div class="modal__icon${o.tone?' modal__icon--'+o.tone:''}">${o.icon.startsWith('<')?o.icon:icon(o.icon)}</div>`:''}
    ${o.title?`<h2 class="modal__title">${o.title}</h2>`:''}${o.sub?`<div class="modal__sub">${o.sub}</div>`:''}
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
  let n=0;const delay=()=>reduced()?0:Math.min(8,n++)*20;
  const mk=(id,inner,locked)=>{
    const b=h(`<button class="cell${o.selected===id?' is-selected':''}${locked?' is-locked':''}" role="option" aria-selected="${o.selected===id}" ${locked?'disabled':''}>${inner}<span class="check">${icon('check')}</span>${locked?`<span class="lock">${icon('lock','glyph glyph--sm')}</span>`:''}</button>`);
    b.style.animationDelay=delay()+'ms';
    b.addEventListener('click',()=>{root.querySelectorAll('.cell').forEach(c=>{c.classList.remove('is-selected');c.setAttribute('aria-selected','false');});b.classList.add('is-selected');b.setAttribute('aria-selected','true');sound('tick');haptic(8);o.onPick&&o.onPick(id);});
    return b;
  };
  if(o.any){const g=h(`<div class="picker__group"><div class="picker__grid"></div></div>`);g.firstChild.append(mk(null,`${icon('any')}<span>${o.any.label||'Any'}</span>`));root.append(g);}
  for(const c of o.cats){
    const ids=c.items.filter(i=>o.items.includes(i));if(!ids.length)continue;
    const g=h(`<div class="picker__group"><div class="picker__head"><i style="background:${c.color};border-radius:${c.shape==='round'?'50%':c.shape==='diamond'?'2px;transform:rotate(45deg)':'2px'}"></i>${c.name}</div><div class="picker__grid"></div></div>`);
    const grid=g.querySelector('.picker__grid');
    ids.forEach(id=>grid.append(mk(id,`<img alt="" src="${o.icon(id)}"><span>${o.name(id)}</span>${o.inputs?`<span class="ins">${o.inputs(id)}</span>`:''}`,o.locked&&o.locked.has(id))));
    root.append(g);
  }
  return root;
}

// ---- small builders ----
function stars(n,opt){opt=opt||{};return `<span class="stars${opt.lg?' stars--lg':''}${opt.animate&&!reduced()?' stars--anim':''}" aria-label="${n} of 3 stars">${[0,1,2].map(k=>`<span ${opt.animate?`style="display:inline-block;animation-delay:${200+k*160}ms"`:''} class="${k<n?'':'off'}">${icon('star')}</span>`).join('')}</span>`;}
function seg(opts,active,onChange){
  const el=h(`<div class="seg" role="tablist"><span class="seg__thumb"></span>${opts.map(o=>`<button class="seg__btn${o.id===active?' is-active':''}" role="tab" data-id="${o.id}">${o.label}</button>`).join('')}</div>`);
  const thumb=el.querySelector('.seg__thumb');
  const place=()=>{const a=el.querySelector('.seg__btn.is-active');if(a){thumb.style.left=a.offsetLeft+'px';thumb.style.width=a.offsetWidth+'px';}};
  el.querySelectorAll('.seg__btn').forEach(b=>b.addEventListener('click',()=>{el.querySelectorAll('.seg__btn').forEach(x=>x.classList.toggle('is-active',x===b));place();sound('tick');onChange(b.dataset.id);}));
  requestAnimationFrame(place);new ResizeObserver(place).observe(el);
  return el;
}
function tweenNumber(el,v,fmt){
  if(!el)return;fmt=fmt||(x=>String(Math.round(x)));
  const from=el._v==null?v:el._v;el._v=v;
  if(from===v||reduced()){el.textContent=fmt(v);return;}
  const t0=performance.now(),d=320;cancelAnimationFrame(el._raf);
  const tick=now=>{const k=Math.min(1,(now-t0)/d),e=1-Math.pow(1-k,3);el.textContent=fmt(from+(v-from)*e);if(k<1)el._raf=requestAnimationFrame(tick);};
  el._raf=requestAnimationFrame(tick);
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
    const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1800;bp.Q.value=.9;bp.connect(rat);
    const ns=ac.createBufferSource();ns.buffer=noiseBuf;ns.loop=true;
    const am=ac.createGain();am.gain.value=.5;const tick=ac.createOscillator(),tg=ac.createGain();tick.type='square';tick.frequency.value=9;tg.gain.value=.5;tick.connect(tg).connect(am.gain);
    ns.connect(am).connect(bp);ns.start();tick.start();
    amb={hum,rat};}
  const t=ac.currentTime;
  amb.hum.gain.setTargetAtTime(on?Math.max(0.0001,.022*work):0.0001,t,.6);
  amb.rat.gain.setTargetAtTime(on?Math.max(0.0001,.012*belts):0.0001,t,.4);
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
    case 'coin':tone(1320,null,.05,'sine',.04);tone(1760,null,.09,'sine',.035,.05);break;
    case 'win':[523,659,784,1047].forEach((f,i)=>tone(f,null,.22,'triangle',.05,i*.09));break;
    case 'fail':tone(330,220,.35,'triangle',.05);break;
    // ---- factory ----
    case 'drill':if(!machinesOn)return;tone(jit(95),55,.09,'triangle',.05);noise(.07,'bandpass',jit(1300,.15),700,2.2,.035);break;
    case 'smelt':if(!machinesOn)return;noise(.28,'lowpass',380,jit(1600,.1),.8,.035);noise(.18,'highpass',5200,null,.7,.008,.06);break;
    case 'craft':if(!machinesOn)return;tone(jit(2300,.08),null,.018,'square',.012);tone(jit(130),70,.08,'triangle',.06,.03);noise(.13,'highpass',jit(3200,.1),5200,.6,.022,.07);break;
    case 'stamp':if(!machinesOn)return;tone(70,45,.14,'triangle',.08);clang(jit(410,.04),.03,.01);noise(.2,'highpass',2600,4800,.6,.02,.05);break;
    case 'lab':if(!machinesOn)return;[0,.07,.15].forEach((d,i)=>tone(jit(520+i*170,.1),jit(900+i*200,.1),.06,'sine',.022,d));break;
    case 'dig':noise(.09,'bandpass',jit(700,.2),300,1.4,.07);tone(jit(120,.1),70,.07,'triangle',.05);break;
    case 'lift':tone(300,620,.12,'sine',.035);noise(.08,'highpass',2400,null,.7,.012);break;
    case 'drop':tone(180,80,.1,'triangle',.08);noise(.05,'bandpass',900,null,1.5,.03);tone(1900,null,.02,'square',.01,.02);break;
    case 'path':{const n=Math.min(8,arguments[1]||1);for(let i=0;i<n;i++)tone(jit(1900-i*60,.04),null,.016,'square',.011,i*.035);tone(200,95,.09,'triangle',.08,n*.035);break;}
    case 'pack':tone(880,1320,.08,'sine',.03);tone(1320,null,.1,'sine',.025,.07);break;
  }
}
function setMuted(m){muted=m;if(m)ambient(0,0);try{localStorage.setItem('throughput-mute',m?'1':'0');}catch(e){}}
function haptic(ms){try{navigator.vibrate&&navigator.vibrate(ms||10);}catch(e){}}
function setReduceMotion(on){document.documentElement.classList.toggle('reduce-motion',on);try{localStorage.setItem('throughput-rm',on?'1':'0');}catch(e){}}
try{if(localStorage.getItem('throughput-rm')==='1')document.documentElement.classList.add('reduce-motion');}catch(e){}

window.UI={icon,h,put,sheet,modal,info,infoBtn,closeInfo,toast,setToastTop,itemPicker,stars,seg,tweenNumber,sound,haptic,closeAll,reduced,
  setMuted,get muted(){return muted;},ambient,setMachineSounds,get machineSounds(){return machinesOn;},setReduceMotion,get current(){return current;},esc};
})();
