/* ============ Modèle ============
 DB = { projects:[ {id,name,procs:[ {id,name,nodes:[],edges:[]} ],cur,chats:[]} ], cur:projectId }  (voir js/workspace.js)
 node = {id,label,type,parent(null|nodeId),x,y,actor,delai,taux,base,desc}
 edge = {id,from,to,label}   (les deux nœuds appartiennent au même niveau)
 Un nœud « contient » les nœuds dont parent == son id : c'est le zoom/dézoom. */
const TYPES={
 debut:{name:'Début / Fin',shape:'pill',w:170,h:54},
 etape:{name:'Étape',shape:'rect',w:190,h:70},
 decision:{name:'Décision',shape:'diamond',w:210,h:100},
 document:{name:'Document généré',shape:'doc',w:190,h:70},
 delai:{name:'Délai / échéance',shape:'hex',w:190,h:64},
 mesure:{name:'Mesure de recouvrement',shape:'rect',w:190,h:70}
};
const KEY='procgraph.v1',THEME_KEY='procgraph.theme';
const $=s=>document.querySelector(s);
const uid=()=>Math.random().toString(36).slice(2,9);
let DB,path=[],sel=null,tx=40,ty=40,k=1,mode=null,linkFrom=null,undo=[],redo=[],editKey=null,dir='TB';

/* ============ Icônes ============ */
const ICONS={
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
 layout:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
 fit:'<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
 up:'<path d="M14 9 9 4 4 9"/><path d="M20 20h-7a4 4 0 0 1-4-4V4"/>',
 undo:'<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
 redo:'<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13"/>',
 download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
 upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
 moon:'<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
 panelL:'<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M9 3v18"/>',
 panelR:'<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M15 3v18"/>',
 search:'<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>',
 trash:'<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
 copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
 edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
 enter:'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
 flow:'<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/><path d="M6.5 9v3.5a2 2 0 0 0 2 2H14"/><path d="m12 12 2 2.5-2 2.5" />',
 code:'<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
 graph:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="m8.2 7 7.6.7M7.3 8.2l3.5 7.8M16.8 10.3l-3.5 5.5"/>',
 image:'<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="9" cy="9" r="1.8"/><path d="m21 15-5-5L5 21"/>',
 x:'<path d="M18 6 6 18M6 6l12 12"/>',
 refresh:'<path d="M21 12a9 9 0 0 0-15.5-6.2L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.2L21 16"/><path d="M16 16h5v5"/>',
 chev:'<path d="m9 6 6 6-6 6"/>',
 dirTB:'<path d="M12 4v16"/><path d="m6 14 6 6 6-6"/>',
 dirLR:'<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
 swap:'<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
 layers:'<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 sparkle:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
 think:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2v.1h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
 chevd:'<path d="m6 9 6 6 6-6"/>',
 send:'<path d="M22 2 11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
 stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
 logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'
};
const ic=(n,s)=>`<svg class="ic" viewBox="0 0 24 24"${s?` style="width:${s}px;height:${s}px"`:''}>${ICONS[n]||''}</svg>`;
function hydrateIcons(root=document){root.querySelectorAll('[data-ic]').forEach(e=>{e.innerHTML=ic(e.dataset.ic)+(e.dataset.keep?e.innerHTML:'')})}

/* ============ Persistance ============ */
function load(){
 try{
  const d=JSON.parse(localStorage.getItem(KEY));
  if(d&&d.projects&&d.projects.length)return d;
  if(d&&d.procs&&d.procs.length){ // ancien format : une seule liste de procédures -> un premier projet
   if(d.seedV!==SEED_V){const old=d.procs.find(p=>p.id==='ituri');if(old){old.id='ituri_v'+(d.seedV||1);old.name+=' (ancienne version)'}d.procs.unshift(seedProc());d.cur='ituri'}
   return{v:3,cur:'p0',projects:[{id:'p0',name:'Province de l\'Ituri',procs:d.procs,cur:d.cur}]};
  }
 }catch(e){}
 return null;
}
/* Les données vivent dans PostgreSQL : save() déclenche l'enregistrement différé (js/sync.js) */
function save(){if(typeof syncSoon==='function')syncSoon()}
const PR=()=>DB.projects.find(p=>p.id===DB.cur)||DB.projects[0];
const P=()=>{const pr=PR();return pr.procs.find(p=>p.id===pr.cur)||pr.procs[0]};
const curParent=()=>path.length?path[path.length-1]:null;
const nodesAt=(par)=>P().nodes.filter(n=>(n.parent||null)===(par||null));
const nodeById=id=>P().nodes.find(n=>n.id===id);
const edgesAt=(par)=>{const ids=new Set(nodesAt(par).map(n=>n.id));return P().edges.filter(e=>ids.has(e.from)&&ids.has(e.to))};
const childCount=id=>P().nodes.filter(n=>n.parent===id).length;
const stateSnap=()=>{const pr=PR();return JSON.stringify({pid:pr.id,procs:pr.procs,cur:pr.cur})};
function snap(){undo.push(stateSnap());if(undo.length>80)undo.shift();redo=[]}
function mutate(fn){snap();fn();save();render()}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2000)}

/* ============ Mise en page automatique ============ */
function layoutLevel(proc,par,d){
 const ns=proc.nodes.filter(n=>(n.parent||null)===(par||null));if(!ns.length)return;
 const ids=new Set(ns.map(n=>n.id));
 const es=proc.edges.filter(e=>ids.has(e.from)&&ids.has(e.to));
 const out={};ns.forEach(n=>{out[n.id]=[]});
 es.forEach(e=>{out[e.from].push(e.to)});
 const state={},dag=[];
 const hasIn=new Set(es.map(e=>e.to));
 const roots=ns.filter(n=>!hasIn.has(n.id)).map(n=>n.id);
 const visit=v=>{state[v]=1;out[v].forEach(w=>{if(state[w]===1)return;dag.push([v,w]);if(!state[w])visit(w)});state[v]=2};
 (roots.length?roots:[ns[0].id]).forEach(r=>{if(!state[r])visit(r)});
 ns.forEach(n=>{if(!state[n.id])visit(n.id)});
 const dagIn={};ns.forEach(n=>{dagIn[n.id]=[]});
 dag.forEach(([a,b])=>{dagIn[b].push(a)});
 const layer={};const L=v=>{if(layer[v]!=null)return layer[v];layer[v]=0;layer[v]=dagIn[v].length?Math.max(...dagIn[v].map(L))+1:0;return layer[v]};
 ns.forEach(n=>L(n.id));
 const layers=[];ns.forEach(n=>{(layers[layer[n.id]]=layers[layer[n.id]]||[]).push(n)});
 const pos={};
 const gapLayer=d==='LR'?110:80,gapNode=d==='LR'?50:60;
 let off=0;
 layers.forEach((arr,i)=>{
  if(!arr)return;
  const bary=n=>{const ps=dagIn[n.id].map(p=>pos[p]).filter(x=>x!=null);return ps.length?ps.reduce((s,x)=>s+x,0)/ps.length:0};
  if(i>0)arr.sort((a,b)=>bary(a)-bary(b));
  const D=arr.map(n=>dims(n));
  const along=D.map(x=>d==='LR'?x.w:x.h),cross=D.map(x=>d==='LR'?x.h:x.w);
  const layerSize=Math.max(...along);
  const total=cross.reduce((s,x)=>s+x,0)+(arr.length-1)*gapNode;
  let c=-total/2;
  arr.forEach((n,j)=>{
   const mid=c+cross[j]/2;pos[n.id]=mid;c+=cross[j]+gapNode;
   if(d==='LR'){n.x=off+layerSize/2;n.y=mid}else{n.y=off+layerSize/2;n.x=mid}
  });
  off+=layerSize+gapLayer;
 });
}

/* ============ Géométrie ============ */
const PAD=26,HEAD=52,MINW=260;
const isOpen=n=>!!n.open&&childCount(n.id)>0;
/* Dimensions d'un nœud : taille normale, ou cadre englobant ses sous-étapes s'il est déplié */
function dims(n){
 if(isOpen(n)){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  P().nodes.filter(c=>c.parent===n.id).forEach(c=>{const d=dims(c);x0=Math.min(x0,c.x-d.w/2);x1=Math.max(x1,c.x+d.w/2);y0=Math.min(y0,c.y-d.h/2);y1=Math.max(y1,c.y+d.h/2)});
  const bw=x1-x0,bh=y1-y0,w=Math.max(MINW,bw+2*PAD),h=bh+HEAD+PAD;
  return{w,h,bx0:x0-(w-2*PAD-bw)/2,by0:y0,open:true};
 }
 const t=TYPES[n.type]||TYPES.etape;return{w:t.w,h:t.h,bx0:0,by0:0,open:false};
}
const size=n=>{const d=dims(n);return[d.w,d.h]};
function border(n,px,py){
 const D=dims(n),hw=D.w/2,hh=D.h/2,dx=px-n.x,dy=py-n.y;if(!dx&&!dy)return[n.x,n.y];
 const dia=!D.open&&(TYPES[n.type]||{}).shape==='diamond';
 const t=dia?1/(Math.abs(dx)/hw+Math.abs(dy)/hh):1/Math.max(Math.abs(dx)/hw,Math.abs(dy)/hh);
 return[n.x+dx*t,n.y+dy*t];
}
function wrap(s,max,maxLines){
 const words=String(s).split(/\s+/),lines=[];let cur='';
 words.forEach(w=>{if((cur+' '+w).trim().length>max&&cur){lines.push(cur);cur=w}else cur=(cur+' '+w).trim()});
 if(cur)lines.push(cur);
 if(lines.length>maxLines){lines.length=maxLines;lines[maxLines-1]=lines[maxLines-1].replace(/.{0,2}$/,'…')}
 return lines;
}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ============ Rendu du graphe ============ */
/* Pastille « renvoi vers un autre module » */
function gotoBadge(n,x,y){
 if(!n.goto||!PR().procs.some(p=>p.id===n.goto))return '';
 return `<g class="gt" transform="translate(${x},${y})"><title>Ouvrir le module lié</title><circle r="9.5" fill="var(--accent)" stroke="#fff" stroke-width="1.5"/><path d="M-3.2,3.2 L3.2,-3.2 M-1.6,-3.2 H3.2 V1.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}
function nodeSVG(n){
 const T=TYPES[n.type]||TYPES.etape,[w,h]=size(n),hw=w/2,hh=h/2;
 let shape;const a='class="shape"';
 switch(T.shape){
  case'pill':shape=`<rect ${a} x="${-hw}" y="${-hh}" width="${w}" height="${h}" rx="${hh}"/>`;break;
  case'diamond':shape=`<polygon ${a} points="0,${-hh} ${hw},0 0,${hh} ${-hw},0" stroke-linejoin="round"/>`;break;
  case'doc':shape=`<path ${a} d="M${-hw},${-hh+8} Q${-hw},${-hh} ${-hw+8},${-hh} H${hw-8} Q${hw},${-hh} ${hw},${-hh+8} V${hh-8} C${hw*.5},${hh+6} ${-hw*.5},${hh-14} ${-hw},${hh-4} Z"/>`;break;
  case'hex':shape=`<polygon ${a} points="${-hw+16},${-hh} ${hw-16},${-hh} ${hw},0 ${hw-16},${hh} ${-hw+16},${hh} ${-hw},0" stroke-linejoin="round"/>`;break;
  default:shape=`<rect ${a} x="${-hw}" y="${-hh}" width="${w}" height="${h}" rx="12"/>`;
 }
 const dia=T.shape==='diamond';
 const lab=wrap(n.label||'(sans titre)',dia?17:Math.floor(w/7.4),dia?3:2);
 const subTxt=[n.actor,n.delai,n.taux].filter(Boolean).join(' · ');
 const sub=subTxt?wrap(subTxt,dia?24:Math.floor(w/6),1)[0]:'';
 const total=lab.length+(sub?1:0),y0=-(total-1)*7.5;
 let t='';
 lab.forEach((l,i)=>t+=`<text class="nt" x="0" y="${y0+i*15+4}" text-anchor="middle" font-size="12.5">${esc(l)}</text>`);
 if(sub)t+=`<text class="ns" x="0" y="${y0+lab.length*15+4}" text-anchor="middle" font-size="10.5">${esc(sub)}</text>`;
 const c=childCount(n.id);
 const badge=c?`<g><rect class="bdg" x="${hw-36}" y="${-hh-10}" width="42" height="19" rx="9.5"/><text class="bdt" x="${hw-15}" y="${-hh+3.5}" text-anchor="middle" font-size="10.5">▸ ${c}</text></g>`:'';
 const isSel=(sel&&sel.k==='n'&&sel.id===n.id)||linkFrom===n.id;
 return `<g class="node t-${n.type}${isSel?' sel':''}" data-node="${n.id}" transform="translate(${n.x},${n.y})">${shape}${t}${badge}${gotoBadge(n,-hw+6,-hh+2)}<circle class="handle" data-handle="${n.id}" cx="${hw+13}" cy="0" r="7.5"/></g>`;
}
function edgesSVG(par){
 const es=edgesAt(par);let s='';
 const has=new Set(es.map(e=>e.from+'>'+e.to));
 es.forEach(e=>{
  const a=nodeById(e.from),b=nodeById(e.to);if(!a||!b)return;
  let[x1,y1]=border(a,b.x,b.y),[x2,y2]=border(b,a.x,a.y);
  const isSel=sel&&sel.k==='e'&&sel.id===e.id;
  let d,mx=(x1+x2)/2,my=(y1+y2)/2;
  const rev=has.has(e.to+'>'+e.from);
  const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1;
  let off=rev?22:0;
  if(!off&&len>420)off=len*.06;
  if(off){const cx=mx-dy/len*off,cy=my+dx/len*off;d=`M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;mx=.25*x1+.5*cx+.25*x2;my=.25*y1+.5*cy+.25*y2}
  else d=`M${x1},${y1} L${x2},${y2}`;
  const cls=e.label==='Oui'?' yes':e.label==='Non'?' no':'';
  const lw=e.label?e.label.length*6.6+16:0;
  s+=`<g class="edge${isSel?' sel':''}" data-edge="${e.id}"><path class="hit" d="${d}"/><path class="vis" d="${d}" marker-end="url(#${isSel?'arrS':'arr'})"/>${e.label?`<rect class="elab" x="${mx-lw/2}" y="${my-10}" width="${lw}" height="20" rx="10"/><text class="et${cls}" x="${mx}" y="${my+4}" text-anchor="middle" font-size="11">${esc(e.label)}</text>`:''}</g>`;
 });
 return s;
}
function applyView(){$('#world').setAttribute('transform',`translate(${tx},${ty}) scale(${k})`);$('#zPct').textContent=Math.round(k*100)+'%'}
let OFF={},ABS={},BOX={};
const offOf=par=>OFF[par||'~']||{x:0,y:0};
function containerSVG(n,ax,ay){
 const D=dims(n),BW=D.w,BH=D.h,hw=BW/2,hh=BH/2;
 const cox=-hw+PAD-D.bx0,coy=-hh+HEAD-D.by0,absx=ax+n.x,absy=ay+n.y;
 OFF[n.id]={x:absx+cox,y:absy+coy};BOX[n.id]={x:absx-hw,y:absy-hh,w:BW,h:BH};
 const inner=levelSVG(n.id,absx+cox,absy+coy);
 const isSel=(sel&&sel.k==='n'&&sel.id===n.id)||linkFrom===n.id;
 const c=childCount(n.id);
 const lab=wrap(n.label||'(sans titre)',Math.floor((BW-110)/7.6),1)[0];
 const subTxt=[n.actor,n.delai,n.taux].filter(Boolean).join(' · ');
 const sub=subTxt?wrap(subTxt,Math.floor((BW-110)/6.2),1)[0]:'';
 const head=`M${-hw},${-hh+HEAD} V${-hh+18} Q${-hw},${-hh} ${-hw+18},${-hh} H${hw-18} Q${hw},${-hh} ${hw},${-hh+18} V${-hh+HEAD} Z`;
 return `<g class="node cont t-${n.type}${isSel?' sel':''}" data-node="${n.id}" transform="translate(${n.x},${n.y})"><rect class="cframe" x="${-hw}" y="${-hh}" width="${BW}" height="${BH}" rx="18"/><path class="chead" d="${head}"/><path class="chev" d="M${-hw+16},${-hh+HEAD/2-3} l5,6 l5,-6"/><text class="nt" x="${-hw+36}" y="${-hh+(sub?21:HEAD/2+4.5)}" font-size="13.5">${esc(lab)}</text>${sub?`<text class="ns" x="${-hw+36}" y="${-hh+37}" font-size="10.5">${esc(sub)}</text>`:''}<rect class="bdg" x="${hw-52}" y="${-hh+HEAD/2-9.5}" width="40" height="19" rx="9.5"/><text class="bdt" x="${hw-32}" y="${-hh+HEAD/2+3.8}" text-anchor="middle" font-size="10.5">▾ ${c}</text>${gotoBadge(n,hw-66,-hh+HEAD/2)}<g transform="translate(${cox},${coy})">${inner}</g><circle class="handle" data-handle="${n.id}" cx="${hw+13}" cy="${-hh+HEAD/2}" r="7.5"/></g>`;
}
function levelSVG(par,ax,ay){
 let s=edgesSVG(par);
 nodesAt(par).forEach(n=>{
  ABS[n.id]={x:ax+n.x,y:ay+n.y};
  s+=isOpen(n)?containerSVG(n,ax,ay):nodeSVG(n);
 });
 return s;
}
function hitContainer(wx,wy){
 let best=null,area=1e18;
 Object.entries(BOX).forEach(([id,b])=>{if(wx>=b.x&&wx<=b.x+b.w&&wy>=b.y+HEAD&&wy<=b.y+b.h&&b.w*b.h<area){best=id;area=b.w*b.h}});
 return best;
}
function renderCanvas(){
 OFF={};ABS={};BOX={};OFF[curParent()||'~']={x:0,y:0};
 const par=curParent();
 $('#world').innerHTML=levelSVG(par,0,0)+'<g id="tmp"></g>';
 applyView();
 $('#empty').hidden=nodesAt(par).length>0;
}
const dotStyle=t=>`background:var(--${t}-bg);border-color:var(--${t}-fg)`;
function renderCrumbs(){
 let h='';
 if(path.length)h+=`<a data-c="up" title="Niveau supérieur" style="padding:4px 6px">${ic('up',15)}</a>`;
 h+=path.length?`<a data-c="-1">${esc(P().name)}</a>`:`<b>${esc(P().name)}</b>`;
 path.forEach((id,i)=>{const n=nodeById(id);if(!n)return;h+=`<i>›</i>${i===path.length-1?`<b>${esc(n.label)}</b>`:`<a data-c="${i}">${esc(n.label)}</a>`}`});
 $('#crumbs').innerHTML=h;
}
function renderTree(){
 let h=`<div class="item${!path.length&&!sel?' cur':''}" data-t="">${ic('graph',16)}<span class="t">Vue d'ensemble</span><span class="cnt">${nodesAt(null).length}</span></div>`;
 const walk=(par,depth)=>{
  P().nodes.filter(n=>(n.parent||null)===par&&childCount(n.id)).forEach(n=>{
   h+=`<div class="item${sel&&sel.k==='n'&&sel.id===n.id?' cur':''}" data-t="${n.id}" style="padding-left:${9+depth*16}px" title="${esc(n.label)}"><span class="dotc" style="${dotStyle(n.type)}"></span><span class="t">${esc(n.label)}</span><span class="cnt">${isOpen(n)?'▾':'▸'} ${childCount(n.id)}</span></div>`;
   walk(n.id,depth+1);
  });
 };
 walk(null,1);
 $('#tree').innerHTML=h;
}
function renderLegend(){
 $('#legend').innerHTML=Object.entries(TYPES).map(([i,t])=>`<span class="chip"><span class="dotc" style="${dotStyle(i)}"></span>${t.name}</span>`).join('');
}
function depthOf(id){let d=0,n=nodeById(id);while(n){d++;n=n.parent?nodeById(n.parent):null}return d}
function renderInspector(){
 const R=$('#insp');
 if(sel&&sel.k==='n'){
  const n=nodeById(sel.id);if(!n){sel=null;return renderInspector()}
  const f=(key,lab,ph)=>`<div class="field"><label>${lab}</label><input class="in" data-f="${key}" value="${esc(n[key])}" placeholder="${ph}"></div>`;
  R.innerHTML=`<div class="insp-head"><span class="badge" style="${dotStyle(n.type)}">${ic('flow',17)}</span><div><h2>Propriétés du nœud</h2><small>${TYPES[n.type].name} · niveau ${depthOf(n.id)}</small></div></div>
   <div class="field"><label>Titre</label><input class="in" data-f="label" value="${esc(n.label)}"></div>
   <div class="field"><label>Type</label><div class="types">${Object.entries(TYPES).map(([i,t])=>`<button data-type="${i}" class="${n.type===i?'on':''}"><span class="dotc" style="${dotStyle(i)}"></span>${t.name}</button>`).join('')}</div></div>
   <div class="grid2">${f('actor','Acteur','Receveur…')}${f('delai','Délai','8 jours…')}</div>
   ${f('taux','Taux / montant / frais','3 % ou 5 %…')}
   ${f('base','Base légale','Article, loi, arrêté…')}
   <div class="field"><label>Renvoie vers un module (procédure)</label><select class="in" data-f="goto"><option value="">— aucun —</option>${PR().procs.filter(p=>p.id!==P().id).map(p=>`<option value="${esc(p.id)}"${n.goto===p.id?' selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
   <div class="field"><label>Description</label><textarea class="in" data-f="desc" placeholder="Précisions, règles, exceptions…">${esc(n.desc)}</textarea></div>
   <div class="actions">
    ${n.goto&&PR().procs.some(p=>p.id===n.goto)?`<button class="btn primary block" data-act="goto">${ic('enter')}Ouvrir le module « ${esc(PR().procs.find(p=>p.id===n.goto).name)} »</button>`:''}
    ${childCount(n.id)?`<button class="btn primary block" data-act="toggle">${ic('layers')}${isOpen(n)?'Replier':'Déplier'} la branche <span class="cnt" style="background:rgba(255,255,255,.22);color:#fff">${childCount(n.id)}</span></button>
    <div class="row"><button class="btn" data-act="addchild">${ic('plus')}Sous-étape</button><button class="btn" data-act="isolate">${ic('enter')}Isoler</button></div>`:`<button class="btn primary block" data-act="addchild">${ic('plus')}Créer le détail (sous-étape)</button>`}
    <div class="row"><button class="btn" data-act="linkfrom">${ic('link')}Relier</button><button class="btn" data-act="dup">${ic('copy')}Dupliquer</button><button class="btn danger" data-act="rm">${ic('trash')}</button></div>
   </div>`;
 }else if(sel&&sel.k==='e'){
  const e=P().edges.find(x=>x.id===sel.id);if(!e){sel=null;return renderInspector()}
  R.innerHTML=`<div class="insp-head"><span class="badge" style="border-color:var(--accent);background:var(--accent-soft);color:var(--accent)">${ic('link',17)}</span><div><h2>Propriétés du lien</h2><small>${esc(nodeById(e.from).label)} → ${esc(nodeById(e.to).label)}</small></div></div>
   <div class="field"><label>Libellé (condition)</label><input class="in" data-f="label" value="${esc(e.label)}" placeholder="Oui, Non, IRL…"></div>
   <div class="legend" style="margin-bottom:14px">${['Oui','Non','Égal','Inférieur','Supérieur'].map(l=>`<button class="chip" data-label="${l}" style="cursor:pointer">${l}</button>`).join('')}</div>
   <div class="actions"><div class="row"><button class="btn" data-act="rev">${ic('swap')}Inverser</button><button class="btn danger" data-act="rm">${ic('trash')}Supprimer</button></div></div>`;
 }else{
  const p=P(),maxD=Math.max(0,...p.nodes.map(n=>depthOf(n.id)));
  R.innerHTML=`<div class="insp-head"><span class="badge" style="border-color:var(--accent);background:var(--accent-soft);color:var(--accent)">${ic('layers',17)}</span><div><h2>Aperçu</h2><small>${esc(p.name)}</small></div></div>
   <div class="stats"><div class="stat"><b>${p.nodes.length}</b><span>nœuds</span></div><div class="stat"><b>${p.edges.length}</b><span>liens</span></div><div class="stat"><b>${maxD}</b><span>niveaux</span></div></div>
   <div class="sec" style="margin-top:20px"><h3>Prise en main</h3><ul class="tips">
    <li>${ic('plus',16)}<span><b>Ajouter</b> : bouton « Ajouter » ou double-clic sur le fond.</span></li>
    <li>${ic('link',16)}<span><b>Relier</b> : sélectionnez un nœud, tirez la poignée vers un autre.</span></li>
    <li>${ic('layers',16)}<span><b>Déplier une branche</b> : cliquez un nœud portant le badge ▸. Ses sous-étapes s'ouvrent sur place, dans un cadre ; cliquez l'en-tête pour replier.</span></li>
    <li>${ic('up',16)}<span><b>Isoler</b> une branche pour ne voir qu'elle : bouton « Isoler », puis fil d'Ariane pour revenir.</span></li>
    <li>${ic('fit',16)}<span><b>Réorganiser</b> : glissez un nœud ou un cadre entier ; le reste s'écarte. Molette ou pincement pour zoomer.</span></li>
   </ul></div>
   <div class="sec"><h3>Raccourcis</h3><div class="card" style="font-size:12.5px;line-height:2"><kbd>N</kbd> ajouter · <kbd>L</kbd> relier · <kbd>F</kbd> ajuster · <kbd>/</kbd> rechercher · <kbd>Entrée</kbd> déplier · <kbd>Suppr</kbd> supprimer · <kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd> annuler/rétablir</div></div>
   <p style="color:var(--mute);font-size:12.5px">Tout est enregistré automatiquement dans ce navigateur. Exportez en JSON pour sauvegarder ou partager.</p>`;
 }
 $('#rDot').hidden=!sel;
}
function renderChrome(){
 $('#bUndo').disabled=!undo.length;$('#bRedo').disabled=!redo.length;
 $('#bUp').disabled=!path.length;$('#bUp').style.opacity=path.length?1:.4;
 $('#bDir').innerHTML=ic(dir==='TB'?'dirTB':'dirLR')+`<span class="lb">${dir==='TB'?'Vertical':'Horizontal'}</span>`;
 $('#bLink').classList.toggle('on',mode==='link');
 $('#tL').classList.toggle('on',app.classList.contains('lo'));
 $('#tR').classList.toggle('on',app.classList.contains('ro'));
}
function render(){renderCrumbs();renderTree();renderCanvas();renderInspector();renderChrome();renderWorkspace();if(typeof renderCtx==='function')renderCtx();if($('#q').value)renderSearch()}

/* ============ Vue ============ */
function fit(force){
 const ns=nodesAt(curParent()),st=$('#stage').getBoundingClientRect();
 if(!ns.length){k=1;tx=st.width/2;ty=st.height/2;return}
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 ns.forEach(n=>{const[w,h]=size(n);x0=Math.min(x0,n.x-w/2);x1=Math.max(x1,n.x+w/2+20);y0=Math.min(y0,n.y-h/2-10);y1=Math.max(y1,n.y+h/2)});
 const top=64,bot=88,availW=st.width-60,availH=st.height-top-bot;
 const fk=Math.max(.1,Math.min(1.1,availW/(x1-x0),availH/(y1-y0)));
 if(!force&&fk<.55){ // grand graphe : zoom lisible, on part du haut
  k=.55;tx=st.width/2-(x0+x1)/2*k;ty=top+10-y0*k;
 }else{
  k=fk;tx=st.width/2-(x0+x1)/2*k;ty=top+availH/2-(y0+y1)/2*k;
 }
}
function zoomAt(f,cx,cy){
 const r=$('#stage').getBoundingClientRect();if(cx==null){cx=r.width/2;cy=r.height/2}
 const nk=Math.max(.1,Math.min(3,k*f));tx=cx-(cx-tx)*nk/k;ty=cy-(cy-ty)*nk/k;k=nk;applyView();
}
function animate(){const w=$('#world');w.classList.remove('enter');void w.getBoundingClientRect();w.classList.add('enter')}
function go(newPath,keepSel){path=newPath;if(!keepSel)sel=null;linkFrom=null;fit();render();animate()}
function enter(id){go([...path,id])}
function pathTo(id){const r=[];let n=nodeById(id);while(n){r.unshift(n.id);n=n.parent?nodeById(n.parent):null}return r}
function centerOn(id){
 const a=ABS[id];if(!a)return;const st=$('#stage').getBoundingClientRect();
 k=Math.max(k,.8);tx=st.width/2-a.x*k;ty=st.height/2-a.y*k;applyView();
}
function captureChain(id){
 const r=[];let n=nodeById(id);
 while(n){r.push({id:n.id,d:dims(n)});n=n.parent?nodeById(n.parent):null}
 return r;
}
/* Après un changement de taille : on garde les voisins à distance (« accordéon ») et on remonte aux cadres parents */
function applyReflow(chain,firstMode){
 chain.forEach((c,i)=>{
  const n=nodeById(c.id);if(!n)return;
  const nd=dims(n),mode=i===0?firstMode:'stay',dw=nd.w-c.d.w,dh=nd.h-c.d.h;
  const oldx=n.x,oldy=n.y;
  if(mode==='stay'){
   // les sous-étapes gardent leur position à l'écran
   if(c.d.open&&nd.open){n.x+=dw/2+(nd.bx0-c.d.bx0);n.y+=dh/2+(nd.by0-c.d.by0)}
   else{n.x+=dw/2;n.y+=dh/2}
  }else{
   const sibs=nodesAt(n.parent||null).filter(s=>s.id!==n.id);
   if(dir==='TB'){n.y+=dh/2;sibs.forEach(s=>{if(s.y>oldy+1)s.y+=dh})}
   else{n.x+=dw/2;sibs.forEach(s=>{if(s.x>oldx+1)s.x+=dw})}
  }
  resolveOverlaps(n.parent||null,n.id);
 });
}
function resolveOverlaps(par,pinId){
 const ns=nodesAt(par),M=28,pin=nodeById(pinId);
 for(let it=0;it<40;it++){
  let moved=false;
  for(let i=0;i<ns.length;i++)for(let j=i+1;j<ns.length;j++){
   const a=ns[i],b=ns[j],da=dims(a),db=dims(b);
   const px=(da.w+db.w)/2+M-Math.abs(b.x-a.x),py=(da.h+db.h)/2+M-Math.abs(b.y-a.y);
   if(px<=0||py<=0)continue;
   let mv,st;
   if(a.id===pinId){mv=b;st=a}else if(b.id===pinId){mv=a;st=b}
   else{const d1=Math.hypot(a.x-pin.x,a.y-pin.y),d2=Math.hypot(b.x-pin.x,b.y-pin.y);if(d2>=d1){mv=b;st=a}else{mv=a;st=b}}
   if(px<py)mv.x+=(mv.x>=st.x?1:-1)*px;else mv.y+=(mv.y>=st.y?1:-1)*py;
   moved=true;
  }
  if(!moved)break;
 }
}
function setOpen(id,val){
 const n=nodeById(id);if(!n||!childCount(id)||!!n.open===val)return false;
 const chain=captureChain(id);n.open=val;applyReflow(chain,'toggle');return true;
}
function toggleOpen(id){
 const n=nodeById(id);if(!n||!childCount(id))return;
 snap();setOpen(id,!n.open);save();render();
}
function relayoutDeep(par){
 nodesAt(par).forEach(n=>{if(isOpen(n))relayoutDeep(n.id)});
 layoutLevel(P(),par,dir);
}
function expandAll(val){
 snap();P().nodes.forEach(n=>{if(childCount(n.id))n.open=val});
 relayoutDeep(curParent());fit(true);save();render();animate();
}
function focusNode(id,quiet){
 const n=nodeById(id);if(!n)return;
 if(!quiet)snap();
 const anc=[];let p=n.parent?nodeById(n.parent):null;
 while(p){anc.unshift(p.id);p=p.parent?nodeById(p.parent):null}
 anc.forEach(a=>setOpen(a,true));
 path=[];sel={k:'n',id};linkFrom=null;save();
 render();centerOn(id);animate();if(!wide())setPanel('l',false);
}

/* ============ Panneaux & thème ============ */
const app=$('#app');
const wide=()=>innerWidth>1100;
function setPanel(side,open){
 const c=side==='l'?'lo':'ro',o=side==='l'?'ro':'lo';
 app.classList.toggle(c,open);
 if(open&&!wide())app.classList.remove(o);
 renderChrome();setTimeout(()=>{if(!nodesAt(curParent()).length)fit();applyView()},280);
}
function setTheme(t){
 document.documentElement.dataset.theme=t;try{localStorage.setItem(THEME_KEY,t)}catch(e){}
 $('#bTheme').innerHTML=ic(t==='dark'?'sun':'moon');$('#bTheme').title=t==='dark'?'Passer au thème clair':'Passer au thème sombre';
}
$('#tL').onclick=()=>setPanel('l',!app.classList.contains('lo'));
$('#tR').onclick=()=>setPanel('r',!app.classList.contains('ro'));
$('#scrim').onclick=()=>{app.classList.remove('lo','ro');renderChrome()};
$('#bTheme').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
let lastWide=wide();
addEventListener('resize',()=>{const w=wide();if(w!==lastWide){lastWide=w;if(w){app.classList.add('lo','ro')}else app.classList.remove('lo','ro');renderChrome()}});

/* ============ Interactions ============ */
const svg=$('#svg'),ptrs=new Map();
const toWorld=e=>{const r=svg.getBoundingClientRect();return[(e.clientX-r.left-tx)/k,(e.clientY-r.top-ty)/k]};
let drag=null,pinch=null,lastTap={key:'',t:0,x:0,y:0};
const mid=()=>{const v=[...ptrs.values()];return{x:(v[0].x+v[1].x)/2,y:(v[0].y+v[1].y)/2,d:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y)||1}};
svg.addEventListener('pointerdown',e=>{
 ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(ptrs.size===2){const m=mid(),r=svg.getBoundingClientRect();drag=null;pinch={d:m.d,k,tx,ty,cx:m.x-r.left,cy:m.y-r.top};return}
 if(ptrs.size>2)return;
 closePops();
 const h=e.target.closest('[data-handle]');
 let nd=e.target.closest('[data-node]'),ed=e.target.closest('[data-edge]');
 if(nd&&ed){if(nd.contains(ed))nd=null;else ed=null}
 editKey=null;
 if(h&&canEdit()){drag={t:'link',from:h.dataset.handle};e.preventDefault();return}
 const now=Date.now(),key=nd?nd.dataset.node:ed?'e'+ed.dataset.edge:'bg';
 if(key==='bg'&&mode!=='link'&&lastTap.key==='bg'&&now-lastTap.t<350&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<24){
  lastTap={key:'',t:0,x:0,y:0};
  const[wx,wy]=toWorld(e),c=hitContainer(wx,wy),par=c||curParent(),o=offOf(par);
  addNode('etape',Math.round((wx-o.x)/10)*10,Math.round((wy-o.y)/10)*10,par);return;
 }
 lastTap={key,t:now,x:e.clientX,y:e.clientY};
 if(nd){
  const id=nd.dataset.node;
  if(mode==='link'){
   if(!linkFrom){linkFrom=id;renderCanvas();toast('Cliquez maintenant la cible')}
   else{if(linkFrom!==id)addEdge(linkFrom,id);linkFrom=null;setMode(null)}
   return;
  }
  sel={k:'n',id};const n=nodeById(id),o=offOf(n.parent),[wx,wy]=toWorld(e);
  drag={t:'node',id,dx:n.x-(wx-o.x),dy:n.y-(wy-o.y),moved:false,tap:childCount(id)>0,sx:e.clientX,sy:e.clientY};render();return;
 }
 if(ed){sel={k:'e',id:ed.dataset.edge};render();return}
 sel=null;linkFrom=null;drag={t:'pan',sx:e.clientX,sy:e.clientY,tx,ty};renderInspector();renderCanvas();renderTree();
});
addEventListener('pointermove',e=>{
 if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinch&&ptrs.size===2){
  const m=mid(),r=svg.getBoundingClientRect(),cx=m.x-r.left,cy=m.y-r.top;
  const nk=Math.max(.1,Math.min(3,pinch.k*m.d/pinch.d));
  tx=cx-(pinch.cx-pinch.tx)*nk/pinch.k;ty=cy-(pinch.cy-pinch.ty)*nk/pinch.k;k=nk;applyView();return;
 }
 if(!drag)return;
 if(drag.t==='pan'){tx=drag.tx+e.clientX-drag.sx;ty=drag.ty+e.clientY-drag.sy;applyView()}
 else if(drag.t==='node'){
  if(!canEdit())return;
  if(!drag.moved){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5)return;snap();drag.moved=true}
  const n=nodeById(drag.id),o=offOf(n.parent),[wx,wy]=toWorld(e);
  const chain=n.parent?captureChain(n.parent):null;
  n.x=Math.round((wx-o.x+drag.dx)/10)*10;n.y=Math.round((wy-o.y+drag.dy)/10)*10;
  if(n.parent)resolveOverlaps(n.parent,n.id);
  if(chain)applyReflow(chain,'stay');
  renderCanvas();
 }else if(drag.t==='link'){
  const a=ABS[drag.from],[wx,wy]=toWorld(e);
  const tmp=$('#tmp');if(tmp&&a)tmp.innerHTML=`<line x1="${a.x}" y1="${a.y}" x2="${wx}" y2="${wy}" style="stroke:var(--accent)" stroke-width="2.2" stroke-dasharray="6 5"/>`;
 }
});
function endPtr(e){
 ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;
 if(!drag)return;const d=drag;drag=null;
 if(d.t==='node'){
  if(d.moved){save();render()}
  else if(d.tap&&e.type==='pointerup')toggleOpen(d.id);
 }
 if(d.t==='link'&&e.type==='pointerup'){
  const el=document.elementFromPoint(e.clientX,e.clientY),nd=el&&el.closest&&el.closest('[data-node]');
  if(nd&&nd.dataset.node!==d.from)addEdge(d.from,nd.dataset.node);else renderCanvas();
 }
}
addEventListener('pointerup',endPtr);addEventListener('pointercancel',endPtr);
svg.addEventListener('wheel',e=>{
 e.preventDefault();const r=svg.getBoundingClientRect();
 zoomAt(e.deltaY<0?1.12:1/1.12,e.clientX-r.left,e.clientY-r.top);
},{passive:false});
$('#zIn').onclick=()=>zoomAt(1.25);$('#zOut').onclick=()=>zoomAt(1/1.25);$('#zFit').onclick=()=>{fit(true);applyView()};

const addTarget=()=>sel&&sel.k==='n'&&nodeById(sel.id)&&isOpen(nodeById(sel.id))?sel.id:curParent();
function addNode(type,x,y,par){
 if(par===undefined)par=addTarget();
 const parent=par?nodeById(par):null;
 if(x==null||y==null){
  if(parent){
   const cs=nodesAt(par);
   if(cs.length){let x0=1e9,x1=-1e9,y1=-1e9;cs.forEach(c=>{const d=dims(c);x0=Math.min(x0,c.x-d.w/2);x1=Math.max(x1,c.x+d.w/2);y1=Math.max(y1,c.y+d.h/2)});x=Math.round((x0+x1)/20)*10;y=Math.round((y1+100)/10)*10}
   else{x=0;y=0}
  }else{
   const st=$('#stage').getBoundingClientRect(),o=offOf(par);
   x=Math.round(((st.width/2-tx)/k-o.x)/10)*10;y=Math.round(((st.height/2-ty)/k-o.y)/10)*10;
  }
 }
 const id=uid();
 snap();
 const wasOpen=parent?isOpen(parent):true,chain=parent?captureChain(par):null;
 P().nodes.push({id,label:type==='etape'?'Nouvelle étape':'Nouveau – '+TYPES[type].name,type,parent:par||null,x,y,actor:'',delai:'',taux:'',base:'',desc:''});
 if(parent){parent.open=true;applyReflow(chain,wasOpen?'stay':'toggle')}
 sel={k:'n',id};save();render();
 if(wide())setPanel('r',true);
 setTimeout(()=>{const i=$('#insp [data-f=label]');if(i&&wide()){i.focus();i.select()}},0);
}
function addEdge(a,b){
 if(nodeById(a).parent!==nodeById(b).parent){toast('Reliez des nœuds du même niveau');renderCanvas();return}
 if(P().edges.some(e=>e.from===a&&e.to===b)){toast('Ce lien existe déjà');renderCanvas();return}
 const id='e'+uid();
 mutate(()=>{P().edges.push({id,from:a,to:b,label:''});sel={k:'e',id}});
 if(wide())setPanel('r',true);
}
async function removeNode(id){
 const kill=new Set([id]);let ch=true;
 while(ch){ch=false;P().nodes.forEach(n=>{if(n.parent&&kill.has(n.parent)&&!kill.has(n.id)){kill.add(n.id);ch=true}})}
 const sub=kill.size-1;
 if(sub&&!await uiConfirm(`Ce nœud contient ${sub} sous-élément(s), qui seront supprimés avec lui.`,{title:'Supprimer ce nœud ?',ok:'Supprimer',danger:true}))return;
 const par=nodeById(id).parent;
 snap();
 const chain=par?captureChain(par):null;
 P().nodes=P().nodes.filter(n=>!kill.has(n.id));P().edges=P().edges.filter(e=>!kill.has(e.from)&&!kill.has(e.to));sel=null;
 if(chain)applyReflow(chain,'stay');
 save();render();
}
function removeSel(){
 if(!sel)return;
 if(sel.k==='n')removeNode(sel.id);
 else mutate(()=>{P().edges=P().edges.filter(e=>e.id!==sel.id);sel=null});
}
function setMode(m){mode=m;if(!m)linkFrom=null;svg.style.cursor=m?'crosshair':'';renderChrome();renderCanvas()}

/* palette « Ajouter » */
function closePops(){$('#palette').hidden=true;$('#mExp').hidden=true}
$('#bAdd').onclick=e=>{
 e.stopPropagation();const p=$('#palette');
 if(!p.hidden){p.hidden=true;return}
 $('#mExp').hidden=true;
 const tg=addTarget(),tn=tg?nodeById(tg):null;
 p.innerHTML=`<h4>${tn?'Ajouter dans « '+esc(tn.label)+' »':'Type de nœud'}</h4>`+Object.entries(TYPES).map(([i,t])=>`<button data-add="${i}"><span class="dotc" style="${dotStyle(i)}"></span>${t.name}</button>`).join('');
 p.hidden=false;
};
$('#palette').onclick=e=>{const b=e.target.closest('[data-add]');if(!b)return;closePops();addNode(b.dataset.add)};
$('#bExp').onclick=e=>{e.stopPropagation();$('#palette').hidden=true;$('#mExp').hidden=!$('#mExp').hidden};
document.addEventListener('click',e=>{if(!e.target.closest('#palette,#mExp,#bAdd,#bExp'))closePops()});
$('#mExp').onclick=()=>setTimeout(closePops,0);

/* inspecteur */
$('#insp').addEventListener('input',e=>{
 const f=e.target.dataset.f;if(!f||!sel)return;
 const key=sel.k+sel.id+f;if(editKey!==key){snap();editKey=key}
 const o=sel.k==='n'?nodeById(sel.id):P().edges.find(x=>x.id===sel.id);
 o[f]=e.target.value;save();renderCanvas();renderCrumbs();renderTree();
});
$('#insp').addEventListener('click',e=>{
 if(!sel)return;
 const ty=e.target.closest('[data-type]'),lb=e.target.closest('[data-label]'),ac=e.target.closest('[data-act]');
 if(ty){mutate(()=>{nodeById(sel.id).type=ty.dataset.type});return}
 if(lb){mutate(()=>{P().edges.find(x=>x.id===sel.id).label=lb.dataset.label});return}
 if(!ac)return;const a=ac.dataset.act;
 if(a==='toggle')toggleOpen(sel.id);
 else if(a==='goto'){const n=nodeById(sel.id);if(n&&n.goto)openProc(n.goto)}
 else if(a==='isolate')enter(sel.id);
 else if(a==='addchild')addNode('etape',null,null,sel.id);
 else if(a==='rm')removeSel();
 else if(a==='linkfrom'){setMode('link');linkFrom=sel.id;renderCanvas();toast('Cliquez la cible');if(!wide())setPanel('r',false)}
 else if(a==='dup'){const n=nodeById(sel.id),c={...n,id:uid(),x:n.x+40,y:n.y+60,label:n.label+' (copie)'};mutate(()=>{P().nodes.push(c);sel={k:'n',id:c.id}})}
 else if(a==='rev'){mutate(()=>{const ed=P().edges.find(x=>x.id===sel.id);[ed.from,ed.to]=[ed.to,ed.from]})}
});
$('#crumbs').addEventListener('click',e=>{
 const a=e.target.closest('[data-c]');if(!a)return;const c=a.dataset.c;
 go(c==='up'?path.slice(0,-1):path.slice(0,+c+1));
});
$('#tree').addEventListener('click',e=>{const t=e.target.closest('[data-t]');if(!t)return;if(t.dataset.t)focusNode(t.dataset.t);else{go([]);if(!wide())setPanel('l',false)}});

/* recherche */
function renderSearch(){
 const q=$('#q').value.trim().toLowerCase(),R=$('#results');
 if(!q){R.innerHTML='';return}
 const res=P().nodes.filter(n=>(n.label+' '+n.actor+' '+n.delai+' '+n.taux+' '+n.desc).toLowerCase().includes(q)).slice(0,30);
 R.innerHTML=res.length?res.map(n=>{const par=n.parent?nodeById(n.parent):null;return`<div class="item" data-s="${n.id}"><span class="dotc" style="${dotStyle(n.type)}"></span><span class="t">${esc(n.label)}<br><small>${par?esc(par.label):'Vue d\'ensemble'}</small></span></div>`}).join(''):'<div class="item" style="color:var(--mute);cursor:default">Aucun résultat</div>';
}
$('#q').addEventListener('input',renderSearch);
$('#results').addEventListener('click',e=>{const s=e.target.closest('[data-s]');if(s)focusNode(s.dataset.s)});

/* clavier */
document.addEventListener('keydown',e=>{
 const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
 if(e.key==='Escape'){closePops();if(typing)document.activeElement.blur();setMode(null);sel=null;render();return}
 if(typing)return;
 const mod=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
 if(e.key==='Delete'||e.key==='Backspace'){removeSel();e.preventDefault()}
 else if(mod&&key==='z'&&!e.shiftKey){doUndo();e.preventDefault()}
 else if(mod&&(key==='y'||(key==='z'&&e.shiftKey))){doRedo();e.preventDefault()}
 else if(mod)return;
 else if(key==='n'){addNode('etape');e.preventDefault()}
 else if(key==='l')setMode(mode==='link'?null:'link');
 else if(key==='f'){fit(true);applyView()}
 else if(key==='/'){setPanel('l',true);setTimeout(()=>$('#q').focus(),50);e.preventDefault()}
 else if(e.key==='Enter'&&sel&&sel.k==='n')toggleOpen(sel.id);
 else if(e.altKey&&e.key==='ArrowUp'&&path.length)go(path.slice(0,-1));
});
function restoreState(json){
 const s=JSON.parse(json),pr=DB.projects.find(p=>p.id===s.pid);
 if(!pr)return toast('Le projet de cette action n'+String.fromCharCode(39)+'existe plus');
 DB.cur=pr.id;pr.procs=s.procs;pr.cur=pr.procs.some(p=>p.id===s.cur)?s.cur:pr.procs[0].id;
 path=path.filter(id=>nodeById(id));sel=null;save();render();
}
function doUndo(){if(!undo.length)return toast('Rien à annuler');redo.push(stateSnap());restoreState(undo.pop())}
function doRedo(){if(!redo.length)return toast('Rien à rétablir');undo.push(stateSnap());restoreState(redo.pop())}

/* barre d'outils */
$('#bLink').onclick=()=>setMode(mode==='link'?null:'link');
$('#expAll').onclick=()=>expandAll(true);$('#colAll').onclick=()=>expandAll(false);
function relayout(){snap();relayoutDeep(curParent());save();fit(true);render();animate()}
$('#bLayout').onclick=relayout;
$('#bDir').onclick=()=>{dir=dir==='TB'?'LR':'TB';relayout()};
$('#bUp').onclick=()=>{if(path.length)go(path.slice(0,-1))};
$('#bUndo').onclick=doUndo;$('#bRedo').onclick=doRedo;

/* exports */
const dlg=$('#dlg');let dlgFile={name:'',type:''};
function showDlg(title,text,name,type){$('#dlgT').textContent=title;$('#dlgTx').value=text;dlgFile={name,type};dlg.showModal()}
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
$('#dlgSave').onclick=()=>download(dlgFile.name,$('#dlgTx').value,dlgFile.type);
$('#dlgCopy').onclick=()=>{$('#dlgTx').select();document.execCommand('copy');toast('Copié dans le presse-papiers')};
$('#bJson').onclick=()=>showDlg('Export JSON (tout l\'espace de travail, sans clés d\'API)',JSON.stringify(DB,null,1),'procedures.json','application/json');
const cssv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function exportStyle(){
 let c=`.nt{fill:${cssv('--nt')};font-weight:600}.ns{fill:${cssv('--ns')}}.edge path.vis{fill:none;stroke:${cssv('--edge')};stroke-width:1.7}.edge path.hit{display:none}.handle{display:none}.mk{fill:${cssv('--edge')}}.elab{fill:${cssv('--surface')};stroke:${cssv('--line')}}.et{fill:${cssv('--ink')};font-weight:650}.et.yes{fill:${cssv('--yes')}}.et.no{fill:${cssv('--no')}}.bdg{fill:${cssv('--ink')}}.bdt{fill:${cssv('--surface')};font-weight:700}`;
 c+=`.cframe{fill-opacity:.3;stroke-width:1.7}.chead{stroke-width:1.7}.chev{fill:none;stroke:${cssv('--nt')};stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`;
 Object.keys(TYPES).forEach(t=>c+=`.t-${t}>.shape,.t-${t}>.cframe,.t-${t}>.chead{fill:${cssv('--'+t+'-bg')};stroke:${cssv('--'+t+'-fg')};stroke-width:1.7}`);
 return c;
}
$('#bSvg').onclick=()=>{
 const ns=nodesAt(curParent());if(!ns.length)return toast('Niveau vide');
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;ns.forEach(n=>{const[w,h]=size(n);x0=Math.min(x0,n.x-w/2-20);x1=Math.max(x1,n.x+w/2+30);y0=Math.min(y0,n.y-h/2-20);y1=Math.max(y1,n.y+h/2+20)});
 const body=levelSVG(curParent(),0,0);
 const out=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${x1-x0} ${y1-y0}" width="${x1-x0}" height="${y1-y0}" font-family="Segoe UI,Arial,sans-serif"><rect x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" fill="${cssv('--canvas')}"/><defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path class="mk" d="M0,0 L10,5 L0,10 z"/></marker><marker id="arrS" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path class="mk" d="M0,0 L10,5 L0,10 z"/></marker></defs><style>${exportStyle()}</style>${body}</svg>`;
 download((path.length?nodeById(curParent()).label:P().name).replace(/[^\w\-]+/g,'_')+'.svg',out,'image/svg+xml');
 toast('Image SVG exportée');
};
const q=s=>"'"+String(s??'').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\n/g,'\\n')+"'";
$('#bCypher').onclick=()=>{
 const p=P();let c=`// Procédure : ${p.name}\n// Modèle graphe : (Etape)-[:ENSUITE {label}]->(Etape) ; (Etape)-[:CONTIENT]->(Etape) pour le détail imbriqué\n\n`;
 c+=`// --- Schéma Kùzu (ignorer pour Neo4j) ---\nCREATE NODE TABLE Etape(id STRING, procedure STRING, label STRING, type STRING, acteur STRING, delai STRING, taux STRING, base_legale STRING, description STRING, PRIMARY KEY(id));\nCREATE REL TABLE ENSUITE(FROM Etape TO Etape, label STRING);\nCREATE REL TABLE CONTIENT(FROM Etape TO Etape);\n\n// --- Nœuds ---\n`;
 p.nodes.forEach(n=>c+=`CREATE (:Etape {id:${q(p.id+':'+n.id)}, procedure:${q(p.name)}, label:${q(n.label)}, type:${q(n.type)}, acteur:${q(n.actor)}, delai:${q(n.delai)}, taux:${q(n.taux)}, base_legale:${q(n.base)}, description:${q(n.desc)}});\n`);
 c+=`\n// --- Enchaînements ---\n`;
 p.edges.forEach(e=>c+=`MATCH (a:Etape {id:${q(p.id+':'+e.from)}}), (b:Etape {id:${q(p.id+':'+e.to)}}) CREATE (a)-[:ENSUITE {label:${q(e.label)}}]->(b);\n`);
 c+=`\n// --- Hiérarchie (zoom) ---\n`;
 p.nodes.filter(n=>n.parent).forEach(n=>c+=`MATCH (a:Etape {id:${q(p.id+':'+n.parent)}}), (b:Etape {id:${q(p.id+':'+n.id)}}) CREATE (a)-[:CONTIENT]->(b);\n`);
 showDlg('Export graphe (Cypher)',c,p.id+'.cypher','text/plain');
};
$('#bImport').onclick=()=>$('#file').click();
$('#file').onchange=e=>{
 const f=e.target.files[0];if(!f)return;const r=new FileReader();
 r.onload=()=>{try{const d=JSON.parse(r.result);
  const list=d.projects&&d.projects.length?d.projects:(d.procs&&d.procs.length?[{name:'Import du '+new Date().toLocaleDateString('fr-FR'),procs:d.procs,cur:d.cur}]:null);
  if(!list)throw 0;
  // jamais de remplacement : les projets importés s'ajoutent, avec de nouveaux identifiants
  let last=null;
  list.forEach(src=>{const c=clone(src);c.id=puid();c.role='owner';c.version=0;c.name=(c.name||'Projet importé')+' (import)';c.chats=[];delete c.curChat;DB.projects.push(c);last=c});
  ensureWorkspace();switchProject(last.id);toast(list.length+' projet(s) importé(s)');
 }catch(x){toast('Fichier invalide')}};
 r.readAsText(f);e.target.value='';
};

