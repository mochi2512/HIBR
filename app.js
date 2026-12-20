(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MODE=(window.claude&&window.claude.use)?'claude':'static';
const LS={
  get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  del(k){try{localStorage.removeItem(k)}catch(e){}}
};

/* ---------- source kept so the Claude-hosted page can republish itself ---------- */
const KEEP=$$('[data-keep]').map(e=>e.outerHTML);
const jsEl=document.getElementById('app-js');
const JS_SRC=jsEl&&!jsEl.src?jsEl.textContent:'';
const SHELL='<div id="app"></div><div id="layer" hidden></div><div id="toast" class="toast" role="status" aria-live="polite" hidden></div>';
const RESET=':root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}';
function buildDoc(d){
  const json=JSON.stringify(d).replace(/</g,'\\u003c');
  return '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>'+RESET+'</style></head><body>'+KEEP.join('')+SHELL+'<script type="application/json" id="site-data">'+json+'<'+'/script><script id="app-js">'+JS_SRC+'<'+'/script></body></html>';
}

/* ---------- data ---------- */
let DATA=null;
if(window.HIBR_DATA)DATA=window.HIBR_DATA;
else{try{DATA=JSON.parse(document.getElementById('site-data').textContent)}catch(e){}}
function normalize(d){
  if(!d||typeof d!=='object')d={};
  d.site=Object.assign({name:'Hibr',tagline:'',author:'',about:'',topics:[]},d.site||{});
  if(!Array.isArray(d.articles))d.articles=[];
  if(!Array.isArray(d.site.topics))d.site.topics=[];
  d.articles.forEach(a=>{if(!a.cat)a.cat='General';if(!d.site.topics.includes(a.cat))d.site.topics.push(a.cat)});
  d.rev=d.rev||0;
  return d;
}
DATA=normalize(DATA);

const S={q:'',canEdit:false,ready:MODE==='static',art:null,assets:undefined,busy:false,dirty:false,layer:null};
if(MODE==='static'&&LS.get('hibr:owner',false))useWork();
function useWork(){
  S.canEdit=true;
  const w=LS.get('hibr:work',null);
  if(w&&w.rev>(DATA.rev||0)){DATA=normalize(w);S.dirty=true}
}
let saved=LS.get('hibr:saved',[]);if(!Array.isArray(saved))saved=[];

/* ---------- display preferences ---------- */
let prefs=Object.assign({theme:'system',size:'m'},LS.get('hibr:prefs',{}));
function applyPrefs(){
  const r=document.documentElement;
  if(prefs.theme==='light'||prefs.theme==='dark')r.setAttribute('data-theme',prefs.theme);
  else if(r.hasAttribute('data-theme')&&LS.get('hibr:themeSet',false))r.removeAttribute('data-theme');
  if(prefs.size==='s'||prefs.size==='l')r.setAttribute('data-size',prefs.size);else r.removeAttribute('data-size');
}
applyPrefs();

/* ---------- helpers ---------- */
let dLong,dShort;
try{dLong=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric'});dShort=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'})}catch(e){}
const pd=s=>new Date(s+'T12:00:00');
const fdate=(s,long)=>{const d=pd(s);if(isNaN(d))return '';const f=long?dLong:dShort;return f?f.format(d):s};
const words=t=>(String(t||'').trim().match(/\S+/g)||[]).length;
const mins=a=>Math.max(1,Math.round(words(a.body)/200));
const today=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};
const norm=s=>String(s||'').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase();
const arts=()=>[...DATA.articles].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const topics=()=>DATA.site.topics;
const count=c=>DATA.articles.filter(a=>a.cat===c).length;
const newId=()=>'a'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const clone=o=>JSON.parse(JSON.stringify(o));
function toast(msg){const t=$('#toast');if(!t)return;t.textContent=msg;t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>{t.hidden=true},4200)}
const SAFE_SRC=/^(https:\/\/|\/|images\/|data:image\/)/;

function gearPath(){
  const n=8,R=9.8,r=7.3;let d='';
  const pt=(rad,a)=>(12+rad*Math.cos(a)).toFixed(2)+' '+(12+rad*Math.sin(a)).toFixed(2);
  for(let i=0;i<n;i++){
    const c=i*2*Math.PI/n;
    d+=(i?'L':'M')+pt(r,c-.3)+'L'+pt(R,c-.17)+'L'+pt(R,c+.17)+'L'+pt(r,c+.3);
  }
  return d+'Z';
}
const IC={
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bookmark:'<path d="M6 3h12v18l-6-4.5L6 21z"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pen:'<path d="M4 20l1-4L17 4l3 3L8 19z"/><path d="m14 7 3 3"/>',
  left:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
  right:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  spark:'<path d="M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',
  gear:'<path d="'+gearPath()+'"/><circle cx="12" cy="12" r="2.8"/>',
  dots:'<circle cx="5.5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  head:'<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  up:'<path d="M6 15l6-6 6 6"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  trash:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/>',
  top:'<path d="M12 19V5M6 11l6-6 6 6"/>',
  desk:'<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M8 20h8M12 16v4"/>',
  dl:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'
};
const ic=n=>'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+IC[n]+'</svg>';

/* ---------- generated artwork (greyscale line illustrations) ---------- */
function hash(s){let h=2166136261;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){let a=hash(seed);return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const f1=n=>(+n).toFixed(1);
const ART={
  waves(r){
    let g='<circle class="f" cx="'+f1(70+r()*260)+'" cy="'+f1(70+r()*25)+'" r="'+f1(24+r()*14)+'"/>';
    for(let i=0;i<15;i++){
      const y=100+i*12.5,amp=3+r()*9*(.4+i/15),ph=r()*6.3,fr=.018+r()*.014;
      let d='M-4 '+f1(y);
      for(let x=-4;x<=404;x+=6)d+='L'+x+' '+f1(y+Math.sin(x*fr+ph+i*.5)*amp);
      g+='<path class="w" d="'+d+'L404 304L-4 304Z" stroke-width="'+f1(.7+i*.05)+'"/>';
    }
    return g;
  },
  arcs(r){
    const cx=130+r()*140,cy=205+r()*25;let g='';
    for(let i=16;i>=1;i--)g+='<circle class="s" cx="'+f1(cx)+'" cy="'+f1(cy)+'" r="'+(i*16)+'" stroke-width="'+(i%4===0?1.8:.8)+'"/>';
    g+='<circle class="f" cx="'+f1(cx)+'" cy="'+f1(cy)+'" r="20"/>';
    g+='<rect class="bgf" x="0" y="'+f1(cy)+'" width="400" height="'+f1(300-cy)+'"/><line class="s" x1="0" x2="400" y1="'+f1(cy)+'" y2="'+f1(cy)+'" stroke-width="1.6"/>';
    for(let k=1;k<=7;k++){const y=cy+k*9,x1=cx-60+r()*30-k*8,x2=cx+60-r()*30+k*8;g+='<line class="s" x1="'+f1(x1)+'" x2="'+f1(x2)+'" y1="'+f1(y)+'" y2="'+f1(y)+'" stroke-width="'+f1(1.2-k*.1)+'"/>'}
    return g;
  },
  dots(r){
    const cx=130+r()*140,cy=110+r()*30,R=85+r()*15,st=10.5;let g='';
    for(let row=0;row*st<300+st;row++){
      const y=row*st,off=row%2?st/2:0;
      for(let x=off;x<400;x+=st){
        const dx=(x-cx)/R,dy=(y-cy)/R,d2=dx*dx+dy*dy;if(d2>1)continue;
        const z=Math.sqrt(1-d2),b=Math.max(0,Math.min(1,-.45*dx-.5*dy+.75*z)),rad=.5+(st*.5)*(1-b);
        g+='<circle class="f" cx="'+f1(x)+'" cy="'+f1(y)+'" r="'+f1(rad)+'"/>';
      }
    }
    const gy=cy+R+10;
    for(let k=0;k<6;k++)g+='<line class="s" x1="'+f1(cx-R+k*10)+'" x2="'+f1(cx+R-k*10)+'" y1="'+f1(gy+k*8)+'" y2="'+f1(gy+k*8)+'" stroke-width="'+f1(1.4-k*.2)+'"/>';
    return g;
  },
  hatch(r,id){
    let g='<defs>';
    [3.5,5.5,8].forEach((w,i)=>{g+='<pattern id="'+id+i+'" patternUnits="userSpaceOnUse" width="'+w+'" height="'+w+'" patternTransform="rotate('+(30+i*28)+')"><line class="s" x1="0" y1="0" x2="0" y2="'+w+'" stroke-width=".9"/></pattern>'});
    g+='</defs><circle class="f" cx="'+f1(260+r()*100)+'" cy="'+f1(60+r()*30)+'" r="'+f1(18+r()*8)+'"/>';
    [[130,80],[175,70],[225,55]].forEach((b,i)=>{
      const pts=[];
      for(let x=-20;x<=420;x+=30+r()*30)pts.push(f1(x)+','+f1(b[0]-r()*b[1]));
      pts.push('420,310','-20,310');
      const p=pts.join(' ');
      g+='<polygon class="bgf" points="'+p+'"/><polygon class="o" style="fill:url(#'+id+i+')" points="'+p+'"/>';
    });
    return g;
  },
  blocks(r,id){
    let g='<defs><pattern id="'+id+'" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)"><line class="s" x1="0" y1="0" x2="0" y2="5" stroke-width=".9"/></pattern></defs>';
    g+='<circle class="f" cx="'+f1(60+r()*280)+'" cy="'+f1(55+r()*25)+'" r="'+f1(16+r()*8)+'"/>';
    let x=8;
    while(x<392){
      const w=18+r()*34,h=60+r()*150,y=300-h,k=r();
      const fill=k<.3?'fill:url(#'+id+')':k<.45?'fill:var(--art-fg)':'fill:var(--art-bg)';
      g+='<rect class="o" x="'+f1(x)+'" y="'+f1(y)+'" width="'+f1(w)+'" height="'+f1(h+4)+'" style="'+fill+'"/>';
      if(k>=.45&&k<.75){for(let j=1;j<h/16&&j<7;j++)g+='<line class="s" x1="'+f1(x+5)+'" x2="'+f1(x+w-5)+'" y1="'+f1(y+j*16)+'" y2="'+f1(y+j*16)+'" stroke-width=".8"/>'}
      x+=w+3+r()*6;
    }
    return g;
  },
  orbit(r){
    const cx=170+r()*60,cy=130+r()*40;let g='';
    for(let i=1;i<=9;i++){
      const R=i*15+(i>5?(i-5)*9:0);
      g+='<circle class="s" cx="'+f1(cx)+'" cy="'+f1(cy)+'" r="'+R+'" stroke-width="'+(i%3===0?1.5:.8)+'"/>';
      if(r()<.7){const a=r()*6.283;g+='<circle class="f" cx="'+f1(cx+Math.cos(a)*R)+'" cy="'+f1(cy+Math.sin(a)*R)+'" r="'+f1(2.5+r()*5)+'"/>'}
    }
    g+='<circle class="f" cx="'+f1(cx)+'" cy="'+f1(cy)+'" r="13"/>';
    g+='<line class="s" x1="0" x2="400" y1="'+f1(cy)+'" y2="'+f1(cy)+'" stroke-width=".5"/><line class="s" x1="'+f1(cx)+'" x2="'+f1(cx)+'" y1="0" y2="300" stroke-width=".5"/>';
    return g;
  }
};
const ART_KEYS=Object.keys(ART);
const ART_NAMES={waves:'Waves',arcs:'Sunrise',dots:'Dots',hatch:'Hills',blocks:'City',orbit:'Orbits'};
let artN=0;
function art(a){
  if(a.cover&&SAFE_SRC.test(a.cover))return '<img src="'+esc(a.cover)+'" alt="" loading="lazy">';
  const k=ART[a.art]?a.art:'waves';
  const r=rng(String(a.id)+k);
  return '<svg class="artsvg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect class="bgf" width="400" height="300"/>'+ART[k](r,'p'+(++artN)+'x')+'</svg>';
}

/* ---------- article body: light markup (each block takes its own direction) ---------- */
function inline(s){
  return s.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}
function renderBody(txt){
  const t=String(txt||'').replace(/\r/g,'').replace(/^(## .*)$/gm,'\n$1\n');
  return t.split(/\n{2,}/).map(b=>{
    b=b.trim();if(!b)return '';
    if(b.startsWith('## '))return '<h2 dir="auto">'+inline(esc(b.slice(3)))+'</h2>';
    if(b.startsWith('> '))return '<blockquote dir="auto">'+inline(esc(b.replace(/^> ?/gm,'')))+'</blockquote>';
    const ls=b.split('\n');
    if(ls.every(l=>/^- /.test(l)))return '<ul dir="auto">'+ls.map(l=>'<li>'+inline(esc(l.slice(2)))+'</li>').join('')+'</ul>';
    return '<p dir="auto">'+inline(esc(b)).replace(/\n/g,'<br>')+'</p>';
  }).join('');
}
const plainText=s=>String(s).replace(/^(## |> |- )/gm,'').replace(/\*\*/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1');
function autoExcerpt(body){
  const p=plainText(body).replace(/\s+/g,' ').trim();
  if(p.length<=170)return p;
  const cut=p.slice(0,170),i=cut.lastIndexOf(' ');
  return (i>100?cut.slice(0,i):cut)+'…';
}

/* ---------- routing ---------- */
function route(){
  let h='';try{h=decodeURIComponent(location.hash.slice(1))}catch(e){}
  if(h.startsWith('a-'))return{name:'article',id:h.slice(2)};
  if(h.startsWith('topic-'))return{name:'topic',topic:h.slice(6)};
  if(h==='saved')return{name:'saved'};
  if(h==='studio')return{name:'studio'};
  if(h==='write')return{name:'write',id:''};
  if(h.startsWith('write-'))return{name:'write',id:h.slice(6)};
  return{name:'home'};
}
const topicHref=t=>'#topic-'+encodeURIComponent(t);
const isFiltering=r=>r.name!=='home'||!!S.q.trim();
function listFor(r){
  let l=arts();
  if(r.name==='saved')l=l.filter(a=>saved.includes(a.id));
  else if(r.name==='topic')l=l.filter(a=>a.cat===r.topic);
  const q=norm(S.q.trim());
  if(q)l=l.filter(a=>norm(a.title+' '+a.excerpt+' '+a.body+' '+a.cat).includes(q));
  return l;
}
function featured(){
  const all=arts();
  const pick=all.find(a=>a.pick)||(all.length>2?all[1]:null);
  const others=all.filter(a=>a!==pick);
  return{lead:others[0]||null,pick,txt:others[1]||null,rest:others.slice(2)};
}

/* ---------- components ---------- */
const bmBtn=a=>{const on=saved.includes(a.id);return '<button class="bm'+(on?' on':'')+'" data-bm="'+esc(a.id)+'" aria-pressed="'+on+'" aria-label="Save for later">'+ic('bookmark')+'</button>'};
const catTag=a=>'<span class="cat">'+esc(a.cat)+'</span>';
const sampleTag=a=>a.sample?'<span class="tag">Sample</span>':'';
const readFoot=a=>'<div class="foot"><span class="rt">'+ic('clock')+mins(a)+' min read</span>'+sampleTag(a)+'</div>';
function card(a){
  return '<article class="card"><div class="thumb">'+art(a)+bmBtn(a)+'</div><div class="meta">'+catTag(a)+'<span>'+esc(fdate(a.date))+'</span></div><h3 dir="auto"><a href="#a-'+esc(a.id)+'">'+esc(a.title)+'</a></h3><p class="ex" dir="auto">'+esc(a.excerpt)+'</p>'+readFoot(a)+'</article>';
}
function textCard(a){
  return '<article class="card txtcard"><div class="meta">'+catTag(a)+'<span>'+esc(fdate(a.date))+'</span></div><h2 dir="auto"><a href="#a-'+esc(a.id)+'">'+esc(a.title)+'</a></h2><p class="ex" dir="auto">'+esc(a.excerpt)+'</p>'+readFoot(a)+'</article>';
}
function pickCard(a){
  const on=saved.includes(a.id);
  return '<article class="card pick"><div class="thumb">'+art(a)+'</div><div class="pk">'+ic('spark')+'Editor\u2019s pick</div><h3 dir="auto"><a href="#a-'+esc(a.id)+'">'+esc(a.title)+'</a></h3><div class="meta">'+catTag(a)+'<span>'+mins(a)+' min read</span></div><div class="pick-act"><button class="rbtn'+(on?' on':'')+'" data-bm="'+esc(a.id)+'" aria-pressed="'+on+'" aria-label="Save for later">'+ic('bookmark')+'</button><button class="rbtn" data-act="copy-link" data-id="'+esc(a.id)+'" aria-label="Copy link">'+ic('link')+'</button><a class="rbtn" href="#a-'+esc(a.id)+'" aria-label="Read article">'+ic('right')+'</a></div></article>';
}
function header(r){
  const owner=S.canEdit?'<a class="ibtn solid" href="#write">'+ic('pen')+'<span>Write</span></a>':'';
  const nav=topics().filter(t=>count(t)>0||S.canEdit).map(t=>'<a href="'+topicHref(t)+'"'+(r.name==='topic'&&r.topic===t?' aria-current="page"':'')+'>'+esc(t)+'</a>').join('');
  return '<header class="mast"><nav class="navl" aria-label="Topics">'+nav+'</nav><a class="logo" href="#">'+esc(DATA.site.name)+'</a><div class="tools-r"><button class="ibtn" data-act="search" aria-label="Search">'+ic('search')+'</button>'+owner+'<button class="ibtn" data-layer="settings" aria-label="Settings" aria-haspopup="dialog" aria-expanded="false">'+ic('gear')+'</button><button class="ibtn" data-layer="more" aria-label="More options" aria-haspopup="menu" aria-expanded="false">'+ic('dots')+'</button><button class="ibtn" data-layer="menu" aria-label="Menu" aria-haspopup="dialog" aria-expanded="false">'+ic('menu')+'</button></div></header>';
}
function ticker(){
  const l=arts().slice(0,3);
  if(!l.length)return '';
  return '<div class="ticker"><span class="lbl">Start the day here</span><div class="run">'+l.map(a=>'<a href="#a-'+esc(a.id)+'" dir="auto">'+esc(a.title)+'</a>').join('<i>\u2022</i>')+'</div></div>';
}
function footer(){
  return '<footer class="site-foot" id="about"><div><strong>'+esc(DATA.site.name)+'</strong>'+(DATA.site.about?'<p dir="auto">'+esc(DATA.site.about)+'</p>':'')+'</div><nav aria-label="Topics">'+topics().filter(t=>count(t)>0).map(t=>'<a href="'+topicHref(t)+'">'+esc(t)+'</a>').join('')+'</nav><small>\u00a9 '+new Date().getFullYear()+' '+esc(DATA.site.name)+'. All rights reserved.</small></footer>';
}

/* ---------- views ---------- */
function gridHTML(r){
  const l=isFiltering(r)?listFor(r):featured().rest;
  if(!l.length){
    if(isFiltering(r)){
      const why=S.q.trim()?'No articles match your search.':r.name==='saved'?'You have not saved any articles yet. Tap the bookmark on a card to keep it here.':'There are no articles in this topic yet.';
      return '<div class="empty">'+why+'<br><a class="btn" href="#">Browse all articles</a></div>';
    }
    return '<div class="empty">That is everything for now. New pieces are coming.</div>';
  }
  return l.map(card).join('');
}
function viewHome(r){
  const all=arts();
  if(!all.length)return '<div class="empty">Nothing has been published yet.'+(S.canEdit?'<br><a class="btn solid" href="#write">Write the first article</a>':'')+'</div>';
  let out='';
  if(S.canEdit&&all.some(a=>a.sample)&&r.name==='home')out+='<p class="note"><b>You are the site owner.</b> Articles tagged \u201cSample\u201d are placeholders. Edit or delete them from the <a href="#studio">writer\u2019s desk</a>.</p>';
  let head,sub='';
  if(r.name==='topic'){head=r.topic;sub=listFor({name:'topic',topic:r.topic}).length+' articles'}
  else if(r.name==='saved'){head='Saved';sub='Stored on this device only'}
  else if(S.q.trim()){head='Search results'}
  else head='Latest';
  if(r.name==='home'&&!S.q.trim()){
    const f=featured(),items=[f.lead&&card(f.lead),f.pick&&pickCard(f.pick),f.txt&&textCard(f.txt)].filter(Boolean);
    out+='<section class="top" style="--n:'+items.length+'">'+items.join('')+'</section>';
  }else if(r.name==='topic'||r.name==='saved'){
    out+='<div class="pagehead"><h1 dir="auto">'+esc(head)+'</h1><p>'+esc(sub)+'</p></div>';
  }
  const showTitle=!(r.name==='topic'||r.name==='saved');
  out+='<section class="list"'+(showTitle?'':' style="margin-top:0"')+'><div class="sechead">'+(showTitle?'<h2>'+esc(head)+'</h2>':'<span></span>')+'<label class="search">'+ic('search')+'<input id="q" type="search" placeholder="Search articles" value="'+esc(S.q)+'" autocomplete="off" aria-label="Search articles"></label></div><div class="grid" id="grid">'+gridHTML(r)+'</div></section>';
  return out;
}
const notFound=()=>'<div class="empty">We could not find that page.<br><a class="btn" href="#">Back to the front page</a></div>';
function viewArticle(id){
  const a=DATA.articles.find(x=>x.id===id);
  if(!a)return notFound();
  const on=saved.includes(a.id);
  const rel=arts().filter(x=>x.id!==a.id).sort((x,y)=>(y.cat===a.cat)-(x.cat===a.cat)).slice(0,3);
  const listen=('speechSynthesis' in window)?'<button class="lbtn" data-act="listen" data-id="'+esc(a.id)+'">'+ic('head')+'<span>Listen ('+mins(a)+' min)</span></button>':'';
  return '<div class="pg"><i id="pgb"></i></div><div class="read">'
   +'<header class="rh"><a class="back" href="#">'+ic('left')+'All articles</a><p class="kick">'+esc(a.cat)+'</p><h1 dir="auto">'+esc(a.title)+'</h1>'+(a.excerpt?'<p class="deck" dir="auto">'+esc(a.excerpt)+'</p>':'')
   +'<div class="rowact">'+listen+'<button class="lk" data-act="copy-link" data-id="'+esc(a.id)+'">'+ic('link')+'Share</button><button class="lk'+(on?' on':'')+'" data-bm="'+esc(a.id)+'" aria-pressed="'+on+'">'+ic('bookmark')+(on?'Saved':'Bookmark')+'</button><span class="lk">'+ic('clock')+mins(a)+' min read</span>'+(S.canEdit?'<a class="lk" href="#write-'+esc(a.id)+'">'+ic('pen')+'Edit</a>':'')+'</div></header>'
   +'<aside class="side"><div class="by"><span class="lbl">Written by</span><strong>'+esc(a.author||DATA.site.author||DATA.site.name)+'</strong></div>'
   +'<div class="by"><span class="lbl">Published</span><span>'+esc(fdate(a.date,true))+'</span></div>'
   +'<div class="by"><span class="lbl">Topic</span><a href="'+topicHref(a.cat)+'">'+esc(a.cat)+'</a></div>'
   +'<div class="by"><span class="lbl">Reading time</span><span>'+mins(a)+(mins(a)===1?' minute':' minutes')+'</span></div></aside>'
   +'<div class="rb"><figure class="hero" style="margin-inline:0">'+art(a)+'</figure><div class="prose">'+renderBody(a.body)+'</div></div></div>'
   +(rel.length?'<section class="more"><div class="sechead"><h2>Keep reading</h2></div><div class="grid">'+rel.map(card).join('')+'</div></section>':'');
}
function gate(){
  if(!S.ready)return '<div class="empty">Checking your access\u2026</div>';
  if(!S.canEdit)return '<div class="empty">This page is for the site owner.<br><a class="btn" href="#">Back to the front page</a></div>';
  return '';
}
function viewStudio(){
  const g=gate();if(g)return g;
  const rows=arts().map(a=>'<div class="row"><div><strong dir="auto">'+esc(a.title)+'</strong><small>'+esc(a.cat)+' \u00b7 '+esc(fdate(a.date))+(a.sample?' \u00b7 Sample':'')+'</small></div><div class="r-act"><a class="btn sm" href="#a-'+esc(a.id)+'">View</a><a class="btn sm" href="#write-'+esc(a.id)+'">Edit</a><button class="btn sm danger" data-del="'+esc(a.id)+'">Delete</button></div></div>').join('');
  let pub='';
  if(MODE==='static'){
    pub=(S.dirty?'<p class="note warn"><b>You have changes that are not online yet.</b> They are saved in this browser only. Download <code>content.js</code>, replace the old file in your site folder, and upload the folder again.</p>':'<p class="note">Everything here matches your published site.</p>')
      +'<div class="bar-actions"><button class="btn solid" data-act="export">'+ic('dl')+'Download content.js</button>'+(S.dirty?'<button class="btn danger" data-act="discard">Discard changes on this device</button>':'')+'</div>';
  }else{
    pub='<p class="sub">This site lives on Claude. To move it to your own hosting, download your content as <code>content.js</code> and put it in the standalone site folder.</p><div class="bar-actions"><button class="btn" data-act="export">'+ic('dl')+'Download content.js</button></div>';
  }
  return '<div class="panel"><h1>Writer\u2019s desk</h1><p class="sub">Write, edit and delete your articles. Site name, topics and appearance are in Settings (the gear icon).</p><a class="btn solid" href="#write">'+ic('pen')+'New article</a>'
   +'<h2>Your articles</h2>'+(rows||'<p class="sub">No articles yet.</p>')
   +'<h2>'+(MODE==='static'?'Publish your changes':'Take it with you')+'</h2>'+pub+'</div>';
}
function viewWrite(id){
  const g=gate();if(g)return g;
  if(id&&!DATA.articles.some(a=>a.id===id))return notFound();
  const opts=ART_KEYS.map(k=>'<option value="'+k+'">'+ART_NAMES[k]+'</option>').join('');
  const tops=topics().map(t=>'<option value="'+esc(t)+'">'+esc(t)+'</option>').join('');
  return '<div class="panel"><a class="back" href="#studio">'+ic('left')+'Writer\u2019s desk</a><h1>'+(id?'Edit article':'New article')+'</h1><p class="note" id="draft-note" hidden>We restored your unsaved draft from this device.</p>'
   +'<div class="form"><div class="field"><label for="f-title">Title</label><input class="in big" id="f-title" dir="auto" maxlength="140" autocomplete="off"></div>'
   +'<div class="two"><div class="field"><label for="f-cat">Topic</label><select class="in" id="f-cat">'+tops+'<option value="__new">+ New topic\u2026</option></select><input class="in" id="f-newcat" dir="auto" maxlength="30" placeholder="Name of the new topic" hidden></div><div class="field"><label for="f-date">Publish date</label><input class="in" id="f-date" type="date"></div></div>'
   +'<div class="field"><label for="f-ex">Summary shown on the card</label><textarea class="in" id="f-ex" dir="auto" rows="2" maxlength="240"></textarea><p class="hint">Leave it empty and the first lines of the article are used.</p></div>'
   +'<div class="field"><div class="lblrow"><label for="f-body">Article text</label><div class="tb"><button type="button" data-fmt="h2">Heading</button><button type="button" data-fmt="quote">Quote</button><button type="button" data-fmt="list">List</button><button type="button" data-fmt="bold">Bold</button><button type="button" data-fmt="link">Link</button><button type="button" data-act="preview" id="pv-btn">Preview</button></div></div>'
   +'<textarea class="in body-in" id="f-body" dir="auto"></textarea><div class="prose pv" id="pv" hidden></div><p class="hint">Separate paragraphs with a blank line. Start a line with <code>##</code> for a heading, <code>&gt;</code> for a quote or <code>-</code> for a list. Arabic and other right-to-left text lays out correctly on its own.</p></div>'
   +'<div class="field"><label>Cover</label><div class="cover-box"><div class="thumb" id="cv-prev"></div><div class="cover-ctl"><label class="hint" for="f-art">Generated illustration</label><select class="in" id="f-art">'+opts+'</select><label class="hint" for="f-cover">Or use your own image (web address or <code>images/name.jpg</code>)</label><input class="in" id="f-cover" placeholder="images/cover.jpg" autocomplete="off">'+(MODE==='claude'?'<button type="button" class="btn sm" data-act="cover-pick">Upload an image</button><input type="file" id="f-file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>':'')+'</div></div></div>'
   +'<label class="chk"><input type="checkbox" id="f-pick"> Show as \u201cEditor\u2019s pick\u201d (the dark card on the front page)</label>'
   +'<div class="bar-actions"><button class="btn solid" data-act="publish" id="pub">'+(MODE==='static'?'Save article':'Publish article')+'</button><a class="btn" href="#studio">Cancel</a></div></div></div>';
}

/* ---------- menus, drawers, settings ---------- */
const layerEl=document.getElementById('layer');
let SET=null;
function initSet(){
  const s=DATA.site;
  SET={name:s.name,tagline:s.tagline,author:s.author,about:s.about,topics:topics().map(t=>({orig:t,name:t}))};
}
const seg=(key,val,opts)=>'<div class="seg" role="group">'+opts.map(o=>'<button data-pref="'+key+':'+o[0]+'" aria-pressed="'+(val===o[0])+'">'+o[1]+'</button>').join('')+'</div>';
function settingsHTML(){
  let h='<div class="dsec"><h3>Appearance</h3><p class="sub">Applies on this device only.</p>'
   +'<p class="hint" style="margin-bottom:6px">Theme</p>'+seg('theme',prefs.theme,[['system','System'],['light','Light'],['dark','Dark']])
   +'<p class="hint" style="margin:14px 0 6px">Text size</p>'+seg('size',prefs.size,[['s','Small'],['m','Medium'],['l','Large']])+'</div>';
  if(S.canEdit&&SET){
    h+='<div class="dsec"><h3>Your site</h3><p class="sub">Visible to every reader.</p><div class="form">'
     +'<div class="field"><label for="s-name">Site name</label><input class="in" id="s-name" dir="auto" maxlength="30" value="'+esc(SET.name)+'"></div>'
     +'<div class="field"><label for="s-author">Author name</label><input class="in" id="s-author" dir="auto" maxlength="40" value="'+esc(SET.author)+'"></div>'
     +'<div class="field"><label for="s-tag">Tagline</label><input class="in" id="s-tag" dir="auto" maxlength="90" value="'+esc(SET.tagline)+'"></div>'
     +'<div class="field"><label for="s-about">About text in the footer</label><textarea class="in" id="s-about" dir="auto" rows="3" maxlength="240">'+esc(SET.about)+'</textarea></div></div></div>'
     +'<div class="dsec"><h3>Topics</h3><p class="sub">Your writing is grouped into topics. They appear in the top bar and the menu, in this order. A topic that still has articles cannot be deleted.</p>'
     +SET.topics.map((t,i)=>{const n=t.orig?count(t.orig):0;return '<div class="trow"><input class="in" id="t-'+i+'" dir="auto" maxlength="30" value="'+esc(t.name)+'" aria-label="Topic name"><small>'+n+'</small><button class="ibtn" data-t="up:'+i+'" aria-label="Move up"'+(i===0?' disabled':'')+'>'+ic('up')+'</button><button class="ibtn" data-t="down:'+i+'" aria-label="Move down"'+(i===SET.topics.length-1?' disabled':'')+'>'+ic('down')+'</button><button class="ibtn" data-t="del:'+i+'" aria-label="Delete topic"'+(n>0?' disabled title="Move its articles first"':'')+'>'+ic('trash')+'</button></div>'}).join('')
     +'<button class="btn sm" data-t="add">'+ic('plus')+'Add topic</button></div>'
     +'<div class="dsec"><button class="btn solid" data-act="save-site">Save site settings</button></div>';
  }
  return '<aside class="drawer" role="dialog" aria-label="Settings"><div class="dh"><h2>Settings</h2><button class="ibtn" data-close aria-label="Close">'+ic('close')+'</button></div><div class="db">'+h+'</div></aside>';
}
function menuHTML(){
  const sv=saved.filter(id=>DATA.articles.some(a=>a.id===id)).length;
  const tl=topics().filter(t=>count(t)>0||S.canEdit).map(t=>'<a href="'+topicHref(t)+'" data-close-nav><span dir="auto">'+esc(t)+'</span><small>'+count(t)+'</small></a>').join('');
  return '<aside class="drawer" role="dialog" aria-label="Menu"><div class="dh"><h2>'+esc(DATA.site.name)+'</h2><button class="ibtn" data-close aria-label="Close">'+ic('close')+'</button></div><div class="db"><div class="dsec"><h3>Browse</h3><div class="mlist"><a href="#" data-close-nav><span>Latest articles</span><small>'+DATA.articles.length+'</small></a>'+tl+'<a href="#saved" data-close-nav><span>Saved</span><small>'+sv+'</small></a></div></div>'
   +(S.canEdit?'<div class="dsec"><h3>Owner</h3><div class="mlist"><a href="#write" data-close-nav><span>New article</span><small>Write</small></a><a href="#studio" data-close-nav><span>Writer\u2019s desk</span><small>Manage</small></a></div></div>':'')+'</div></aside>';
}
function moreHTML(){
  return '<div class="pop" role="menu"><button role="menuitem" data-act="copy-page">'+ic('link')+'Copy page link</button><a role="menuitem" href="#saved" data-close-nav>'+ic('bookmark')+'Saved articles</a><button role="menuitem" data-act="about">'+ic('info')+'About this site</button><button role="menuitem" data-act="guide">'+ic('spark')+'What do the icons mean?</button>'
   +(S.canEdit?'<hr><a role="menuitem" href="#studio" data-close-nav>'+ic('desk')+'Writer\u2019s desk</a>':'')+'<hr><button role="menuitem" data-act="top">'+ic('top')+'Back to top</button></div>';
}
function guideHTML(){
  const it=[['search','Search','Jump to the search box and find any article by a word.'],['gear','Settings','Theme (light, dark, system) and text size. For the owner it also edits the site name, topics and footer text.'],['dots','More','Quick actions: copy the page link, open saved articles, read about the site, and the writer\u2019s desk for the owner.'],['menu','Menu','The full list of topics, with how many articles each one has.'],['bookmark','Bookmark','Keeps an article in your Saved list on this device.'],['head','Listen','Reads the article aloud using your device\u2019s voice.'],['link','Share','Copies the link of the article so you can send it.'],['clock','Reading time','About how many minutes the article takes to read.'],['pen','Write','Owner only. Opens the editor for a new article.']];
  return '<div class="modal" role="dialog" aria-label="Icon guide"><h2>What the icons mean</h2><ul class="guide">'+it.map(x=>'<li>'+ic(x[0])+'<div><b>'+x[1]+'</b>'+x[2]+'</div></li>').join('')+'</ul><button class="btn solid" data-close>Got it</button></div>';
}
function renderLayer(keepScroll){
  const k=S.layer;
  const old=$('.db',layerEl),sc=old?old.scrollTop:0;
  if(!k){layerEl.innerHTML='';layerEl.hidden=true;$$('[data-layer]').forEach(b=>b.setAttribute('aria-expanded','false'));return}
  layerEl.hidden=false;
  const body=k==='settings'?settingsHTML():k==='menu'?menuHTML():k==='more'?moreHTML():guideHTML();
  layerEl.innerHTML='<div class="layer"><div class="scrim" data-close></div>'+body+'</div>';
  $$('[data-layer]').forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.layer===k)));
  const nb=$('.db',layerEl);
  if(keepScroll&&nb)nb.scrollTop=sc;
  else{const f=$('input,button:not([data-close]),a',layerEl.querySelector('.drawer,.pop,.modal')||layerEl);if(f)f.focus({preventScroll:true})}
}
function openLayer(k){
  if(k==='settings'&&S.canEdit)initSet();
  S.layer=S.layer===k?null:k;renderLayer();
}
function closeLayer(){if(S.layer){S.layer=null;renderLayer()}}

/* ---------- listen (text to speech) ---------- */
let speakId=null;
function stopSpeak(){try{if('speechSynthesis' in window)speechSynthesis.cancel()}catch(e){}speakId=null}
function paintListen(){
  const b=$('[data-act="listen"]');if(!b)return;
  const a=DATA.articles.find(x=>x.id===b.dataset.id);if(!a)return;
  const on=speakId===b.dataset.id;
  b.classList.toggle('on',on);
  $('span',b).textContent=on?'Stop listening':'Listen ('+mins(a)+' min)';
}
function toggleListen(id){
  const a=DATA.articles.find(x=>x.id===id);if(!a||!('speechSynthesis' in window))return;
  if(speakId===id){stopSpeak();paintListen();return}
  stopSpeak();
  const parts=(a.title+'.\n'+plainText(a.body)).split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const lang=/[\u0600-\u06FF]/.test(a.title)?'ar':'en-GB';
  speakId=id;
  parts.forEach((p,i)=>{
    const u=new SpeechSynthesisUtterance(p);u.lang=lang;
    if(i===parts.length-1)u.onend=u.onerror=()=>{if(speakId===id){speakId=null;paintListen()}};
    speechSynthesis.speak(u);
  });
  paintListen();
}

/* ---------- editor ---------- */
let E={id:'',key:'new',cover:''};
const val=id=>{const e=document.getElementById(id);return e?e.value:''};
function draftObj(){return{title:val('f-title'),cat:val('f-cat'),newcat:val('f-newcat'),ex:val('f-ex'),body:val('f-body'),art:val('f-art'),date:val('f-date'),pick:!!($('#f-pick')&&$('#f-pick').checked),cover:val('f-cover')||E.cover}}
function saveDraft(){LS.set('hibr:draft:'+E.key,draftObj())}
function updateCover(){
  const p=$('#cv-prev');if(!p)return;
  p.innerHTML=art({id:E.id||'preview',art:val('f-art'),cover:E.cover});
}
function syncNewCat(){const s=$('#f-cat'),n=$('#f-newcat');if(s&&n)n.hidden=s.value!=='__new'}
function initEditor(id){
  const a=id?DATA.articles.find(x=>x.id===id):null;
  const key=id||'new';
  const dr=LS.get('hibr:draft:'+key,null);
  const src=dr||(a?{title:a.title,cat:a.cat,ex:a.excerpt||'',body:a.body||'',art:a.art||'waves',date:a.date,pick:!!a.pick,cover:a.cover||''}:{title:'',cat:topics()[0]||'__new',ex:'',body:'',art:ART_KEYS[Math.floor(Math.random()*ART_KEYS.length)],date:today(),pick:false,cover:''});
  E={id:id||'',key,cover:src.cover||''};
  $('#f-title').value=src.title||'';
  const cs=$('#f-cat');cs.value=src.cat;if(cs.value!==src.cat)cs.value=topics()[0]||'__new';
  $('#f-newcat').value=src.newcat||'';
  $('#f-ex').value=src.ex||'';
  $('#f-body').value=src.body||'';
  $('#f-art').value=ART[src.art]?src.art:'waves';
  $('#f-date').value=src.date||today();
  $('#f-pick').checked=!!src.pick;
  $('#f-cover').value=E.cover;
  if(dr)$('#draft-note').hidden=false;
  syncNewCat();updateCover();
}
function applyFmt(kind){
  const ta=$('#f-body');if(!ta)return;
  const s=ta.selectionStart,e=ta.selectionEnd,v=ta.value,sel=v.slice(s,e);
  let ins;
  if(kind==='bold')ins='**'+(sel||'bold text')+'**';
  else if(kind==='link')ins='['+(sel||'link text')+'](https://)';
  else{
    const pre={h2:'## ',quote:'> ',list:'- '}[kind];
    const t=sel||(kind==='h2'?'Heading':kind==='quote'?'Quote':'Item');
    const before=v.slice(0,s);
    const pad=before===''?'':before.endsWith('\n\n')?'':before.endsWith('\n')?'\n':'\n\n';
    ins=pad+t.split('\n').map(l=>pre+l).join('\n')+'\n\n';
  }
  ta.value=v.slice(0,s)+ins+v.slice(e);
  ta.focus();ta.selectionStart=ta.selectionEnd=s+ins.length;
  ta.dispatchEvent(new Event('input',{bubbles:true}));
}
async function getAssets(){
  if(S.assets===undefined){try{S.assets=MODE==='claude'?await claude.use('assets'):null}catch(e){S.assets=null}}
  return S.assets;
}
async function shrink(file){
  try{
    const bmp=await createImageBitmap(file);
    const k=Math.min(1,1600/Math.max(bmp.width,bmp.height));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(bmp.width*k));c.height=Math.max(1,Math.round(bmp.height*k));
    c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
    const b=await new Promise(res=>c.toBlob(res,'image/jpeg',.86));
    if(b)return b;
  }catch(e){}
  return file;
}
async function uploadCover(file){
  const A=await getAssets();
  if(!A){toast('Image upload is not available in this view');return}
  toast('Uploading image\u2026');
  try{
    const res=await A.upload(await shrink(file));
    E.cover=res.url;$('#f-cover').value=res.url;updateCover();saveDraft();toast('Image uploaded');
  }catch(e){toast((e&&e.message)?e.message:'Could not upload the image')}
}

/* ---------- saving ---------- */
const ERR={
  conflict:'A newer version of the site was saved while you worked. The page will reload; then try again.',
  not_writer:'You do not have permission to edit this site.',
  not_granted:'You do not have permission to edit this site.',
  too_large:'The site is larger than the allowed size.',
  rate_limited:'Too many saves in a row. Wait a moment and try again.'
};
const busyBtns=()=>$$('[data-act="publish"],[data-act="save-site"],[data-del]');
async function commit(nd,goto,clr){
  if(S.busy)return false;
  nd.rev=Date.now();
  if(MODE==='static'){
    LS.set('hibr:work',nd);DATA=normalize(nd);S.dirty=true;
    if(clr)LS.del(clr);
    closeLayer();
    if(goto&&location.hash!=='#'+goto)location.hash=goto;else render();
    toast('Saved on this device. Open the writer\u2019s desk to publish it online.');
    return true;
  }
  if(!S.art||!JS_SRC){toast('Saving is not available in this view');return false}
  S.busy=true;busyBtns().forEach(b=>b.disabled=true);
  try{
    try{sessionStorage.setItem('hibr:go',goto==null?'':goto);if(clr)sessionStorage.setItem('hibr:clr',clr)}catch(e){}
    await S.art.publish(buildDoc(nd));
    DATA=normalize(nd);S.busy=false;
    if(clr)LS.del(clr);
    closeLayer();
    if(goto!=null&&location.hash!=='#'+goto)location.hash=goto;
    render();toast('Saved');
    return true;
  }catch(e){
    S.busy=false;
    try{sessionStorage.removeItem('hibr:go');sessionStorage.removeItem('hibr:clr')}catch(_){}
    busyBtns().forEach(b=>b.disabled=false);
    toast(ERR[e&&e.code]||'Could not save. Please try again.');
    return false;
  }
}
function doPublish(){
  const title=val('f-title').trim(),body=val('f-body').trim();
  if(!title||!body){toast('Add a title and some text first');return}
  const nd=clone(DATA);
  let cat=val('f-cat');
  if(cat==='__new'){
    cat=val('f-newcat').trim();
    if(!cat){toast('Name the new topic');return}
    if(!nd.site.topics.includes(cat))nd.site.topics.push(cat);
  }
  const a={id:E.id||newId(),title,cat,excerpt:val('f-ex').trim()||autoExcerpt(body),body,date:val('f-date')||today(),art:val('f-art')||'waves'};
  const cv=val('f-cover').trim();
  if(cv){if(!SAFE_SRC.test(cv)){toast('The image address must start with https:// or images/');return}a.cover=cv}
  if($('#f-pick').checked)a.pick=true;
  const i=nd.articles.findIndex(x=>x.id===a.id);
  if(i>=0){const old=nd.articles[i];if(old.author)a.author=old.author;nd.articles[i]=a}else nd.articles.push(a);
  if(a.pick)nd.articles.forEach(x=>{if(x.id!==a.id)delete x.pick});
  commit(nd,'a-'+a.id,'hibr:draft:'+E.key);
}
function saveSite(){
  if(!SET)return;
  const names=SET.topics.map(t=>t.name.trim());
  if(names.some(n=>!n)){toast('A topic name cannot be empty');return}
  if(new Set(names.map(n=>n.toLowerCase())).size!==names.length){toast('Topic names must be different from each other');return}
  const nd=clone(DATA);
  const ren={};SET.topics.forEach((t,i)=>{if(t.orig&&t.orig!==names[i])ren[t.orig]=names[i]});
  nd.articles.forEach(a=>{if(ren[a.cat])a.cat=ren[a.cat]});
  nd.site={name:SET.name.trim()||'Hibr',author:SET.author.trim(),tagline:SET.tagline.trim(),about:SET.about.trim(),topics:names};
  commit(nd,null);
}
let armed=null;
function delArticle(id,btn){
  if(armed!==id){
    armed=id;btn.textContent='Tap again to confirm';
    clearTimeout(delArticle.t);delArticle.t=setTimeout(()=>{armed=null;if(btn.isConnected)btn.textContent='Delete'},4000);
    return;
  }
  armed=null;
  const nd=clone(DATA);
  nd.articles=nd.articles.filter(a=>a.id!==id);
  commit(nd,'studio');
}
function contentJS(){
  return '/* Site content. Replace content.js in your site folder with this file, then upload the folder again. */\nwindow.HIBR_DATA = '+JSON.stringify(DATA,null,2).replace(/<\/script/gi,'<\\/script')+';\n';
}
async function exportData(){
  const txt=contentJS();
  if(MODE==='static'){
    const url=URL.createObjectURL(new Blob([txt],{type:'text/javascript'}));
    const a=document.createElement('a');a.href=url;a.download='content.js';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
    toast('Downloaded content.js');return;
  }
  let d=null;try{d=await claude.use('downloads')}catch(e){}
  if(!d){toast('Downloads are not available in this view');return}
  try{await d.save({filename:'content.js',data:txt});toast('Downloaded content.js')}
  catch(e){
    try{await d.save({filename:'content.js.txt',data:txt});toast('Saved as content.js.txt. Rename it to content.js.')}
    catch(e2){if(!e2||e2.code!=='declined')toast('Could not download the file')}
  }
}

/* ---------- render ---------- */
const app=document.getElementById('app');
function render(){
  const r=route();
  if(MODE==='static'&&!S.canEdit&&(r.name==='studio'||r.name==='write')){LS.set('hibr:owner',true);useWork()}
  let main;
  if(r.name==='article')main=viewArticle(r.id);
  else if(r.name==='studio')main=viewStudio();
  else if(r.name==='write')main=viewWrite(r.id);
  else main=viewHome(r);
  app.innerHTML=header(r)+ticker()+'<main id="main">'+main+'</main>'+footer();
  if(S.layer)$$('[data-layer]').forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.layer===S.layer)));
  if(r.name==='write'&&S.ready&&S.canEdit&&$('#f-title'))initEditor(r.id);
  paintListen();
}
function updateGrid(r){const g=$('#grid');if(g)g.innerHTML=gridHTML(r)}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-layer],[data-close],[data-close-nav],[data-bm],[data-act],[data-fmt],[data-del],[data-pref],[data-t]');
  if(!t)return;
  if(t.dataset.layer){openLayer(t.dataset.layer);return}
  if(t.dataset.closeNav!==undefined){S.layer=null;renderLayer();return}
  if(t.dataset.close!==undefined){closeLayer();return}
  if(t.dataset.pref){
    const[k,v]=t.dataset.pref.split(':');prefs[k]=v;LS.set('hibr:prefs',prefs);
    if(k==='theme')LS.set('hibr:themeSet',true);
    applyPrefs();renderLayer(true);return;
  }
  if(t.dataset.t){
    const[op,ix]=t.dataset.t.split(':'),i=+ix;
    if(op==='add')SET.topics.push({orig:null,name:''});
    else if(op==='del'){const x=SET.topics[i];if(x&&(!x.orig||!count(x.orig)))SET.topics.splice(i,1)}
    else if(op==='up'&&i>0)[SET.topics[i-1],SET.topics[i]]=[SET.topics[i],SET.topics[i-1]];
    else if(op==='down'&&i<SET.topics.length-1)[SET.topics[i+1],SET.topics[i]]=[SET.topics[i],SET.topics[i+1]];
    renderLayer(true);
    if(op==='add'){const ins=$$('.trow .in',layerEl);const l=ins[ins.length-1];if(l)l.focus()}
    return;
  }
  if(t.dataset.bm!==undefined){
    e.preventDefault();
    const id=t.dataset.bm,i=saved.indexOf(id);
    if(i>=0)saved.splice(i,1);else saved.push(id);
    LS.set('hibr:saved',saved);
    const sy=window.scrollY;render();window.scrollTo(0,sy);
    return;
  }
  if(t.dataset.fmt){applyFmt(t.dataset.fmt);return}
  if(t.dataset.del){delArticle(t.dataset.del,t);return}
  const act=t.dataset.act;
  if(act==='copy-link'||act==='copy-page'){
    const base=location.href.split('#')[0];
    const url=act==='copy-link'&&t.dataset.id?base+'#a-'+t.dataset.id:location.href;
    (async()=>{try{await navigator.clipboard.writeText(url);toast('Link copied')}catch(_){toast('Copy the link from the address bar')}})();
    closeLayer();
  }
  else if(act==='search'){
    if(route().name==='article'||route().name==='studio'||route().name==='write'){S.q='';location.hash=''}
    setTimeout(()=>{const q=$('#q');if(q){q.scrollIntoView({block:'center'});q.focus()}},80);
  }
  else if(act==='about'){closeLayer();const f=$('#about');if(f)f.scrollIntoView({behavior:'smooth'})}
  else if(act==='top'){closeLayer();window.scrollTo({top:0,behavior:'smooth'})}
  else if(act==='guide'){S.layer='guide';renderLayer()}
  else if(act==='listen')toggleListen(t.dataset.id);
  else if(act==='publish')doPublish();
  else if(act==='save-site')saveSite();
  else if(act==='export')exportData();
  else if(act==='discard'){
    if(confirmDiscard()){LS.del('hibr:work');S.dirty=false;toast('Local changes discarded. Reloading\u2026');setTimeout(()=>location.reload(),600)}
  }
  else if(act==='preview'){
    const pv=$('#pv'),ta=$('#f-body');
    if(pv.hidden){pv.innerHTML=renderBody(ta.value)||'<p>Nothing to preview yet.</p>';pv.hidden=false;ta.hidden=true;t.textContent='Edit'}
    else{pv.hidden=true;ta.hidden=false;t.textContent='Preview'}
  }
  else if(act==='cover-pick'){const f=$('#f-file');if(f)f.click()}
});
let discardArmed=0;
function confirmDiscard(){
  if(Date.now()-discardArmed<4000)return true;
  discardArmed=Date.now();toast('Tap \u201cDiscard changes\u201d again to confirm');return false;
}
document.addEventListener('input',e=>{
  const t=e.target,id=t.id||'';
  if(id==='q'){
    const r=route(),was=isFiltering(r);
    S.q=t.value;
    if(was!==isFiltering(r)){
      render();
      const q=$('#q');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}
    }else updateGrid(r);
    return;
  }
  if(SET&&layerEl.contains(t)){
    if(id==='s-name')SET.name=t.value;
    else if(id==='s-author')SET.author=t.value;
    else if(id==='s-tag')SET.tagline=t.value;
    else if(id==='s-about')SET.about=t.value;
    else if(/^t-\d+$/.test(id)){const x=SET.topics[+id.slice(2)];if(x)x.name=t.value}
    return;
  }
  if(route().name==='write'&&t.closest&&t.closest('.panel')){
    if(id==='f-cover'){E.cover=t.value.trim();updateCover()}
    clearTimeout(input.h);input.h=setTimeout(saveDraft,500);
  }
});
function input(){}
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='f-art'){updateCover();saveDraft()}
  if(t.id==='f-cat'){syncNewCat();saveDraft()}
  if(t.id==='f-file'&&t.files&&t.files[0]){uploadCover(t.files[0]);t.value=''}
  if(t.id==='f-pick'||t.id==='f-date')saveDraft();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeLayer()});
window.addEventListener('hashchange',()=>{S.q='';closeLayer();stopSpeak();window.scrollTo(0,0);render()});
window.addEventListener('scroll',()=>{
  const b=document.getElementById('pgb');if(!b)return;
  const h=document.documentElement.scrollHeight-window.innerHeight;
  b.style.transform='scaleX('+(h>0?Math.min(1,window.scrollY/h):0)+')';
},{passive:true});

/* ---------- boot ---------- */
try{
  const go=sessionStorage.getItem('hibr:go');
  if(go!==null){
    sessionStorage.removeItem('hibr:go');
    const c=sessionStorage.getItem('hibr:clr');
    if(c){LS.del(c);sessionStorage.removeItem('hibr:clr')}
    if(go!==''&&location.hash!=='#'+go)location.hash=go;
  }
}catch(e){}
render();
if(MODE==='claude'){
  (async()=>{
    try{
      const[u,ar]=await Promise.all([claude.use('user'),claude.use('artifact')]);
      S.art=ar;
      const can=u&&u.canEdit?await u.canEdit():false;
      S.canEdit=!!(can&&ar);
    }catch(e){}
    S.ready=true;render();
  })();
  setTimeout(()=>{if(!S.ready){S.ready=true;render()}},5000);
}
})();
