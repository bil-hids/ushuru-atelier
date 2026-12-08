/* ============================================================
   Espace de travail : PROJETS (dossiers) › PROCÉDURES (schémas) + CONVERSATIONS IA par projet.
   DB = { v:3, cur:projectId, projects:[ {id,name,desc,created,procs:[],cur,chats:[],curChat} ] }
   ============================================================ */
const DEFAULT_CHAT='Nouvelle conversation';
/* Identifiant unique de projet (UUID v4), y compris hors HTTPS */
function puid(){
 const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;
 const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
const isOwner=p=>!!p&&p.role==='owner';
const canEdit=()=>{const p=typeof PR==='function'&&DB&&DB.projects?PR():null;return !p||p.role!=='viewer'};
const newChatObj=name=>({id:uid(),name:name||DEFAULT_CHAT,created:Date.now(),updated:Date.now(),messages:[]});
/* model : 'dgi' (modèle complet par modules), 'ituri' (ancien exemple, une seule procédure) ou 'vide' */
function newProjectObj(name,model){
 if(model===true)model='ituri';
 let procs,cur,desc='';
 if(model==='dgi'){const d=seedDGI();procs=d.procs;cur=d.cur;desc=d.desc}
 else if(model==='ituri'){procs=[seedProc()];cur=procs[0].id}
 else{procs=[{id:uid(),name:'Procédure 1',nodes:[],edges:[]}];cur=procs[0].id}
 const ch=newChatObj();
 return{id:puid(),name,desc,created:Date.now(),role:'owner',version:0,procs,cur,chats:[ch],curChat:ch.id};
}
function newWorkspace(example){const p=newProjectObj(example?'Ushuru':'Mon premier projet',example?'dgi':'vide');return{v:3,cur:p.id,projects:[p]}}
function ensureWorkspace(example){
 if(!DB.projects||!DB.projects.length)DB=newWorkspace(example);
 DB.projects.forEach(p=>{
  p.procs=p.procs||[];
  if(!p.procs.length)p.procs.push({id:uid(),name:'Procédure 1',nodes:[],edges:[]});
  if(!p.procs.some(x=>x.id===p.cur))p.cur=p.procs[0].id;
  p.chats=p.chats||[];
  if(!p.chats.length)p.chats.push(newChatObj());
  if(!p.chats.some(c=>c.id===p.curChat))p.curChat=p.chats[0].id;
  p.created=p.created||Date.now();p.role=p.role||'owner';p.version=p.version||0;
 });
 if(!DB.projects.some(p=>p.id===DB.cur))DB.cur=DB.projects[0].id;
}
const curChat=()=>{const pr=PR();return pr.chats.find(c=>c.id===pr.curChat)||pr.chats[0]};
const clone=o=>JSON.parse(JSON.stringify(o));
function resetView(){undo=[];redo=[];path=[];sel=null;linkFrom=null;if(typeof setMode==='function')setMode(null)}

/* ---------- Projets ---------- */
function switchProject(id){
 if(!DB.projects.some(p=>p.id===id))return;
 if(typeof aiRunning!=='undefined'&&aiRunning&&id!==DB.cur)return toast('Arrêtez d\'abord la réponse de l\'assistant en cours');
 DB.cur=id;try{localStorage.setItem('procgraph.cur.'+(AUTH.user&&AUTH.user.id),id)}catch(e){}
 resetView();save();fit();render();animate();if(typeof renderChat==='function')renderChat();
}
function createProject(name,model){
 const p=newProjectObj(name,model);DB.projects.push(p);switchProject(p.id);return p;
}
async function renameProject(id){
 const p=DB.projects.find(x=>x.id===id);if(!p)return;
 if(!isOwner(p))return toast('Seul le propriétaire peut renommer le projet');
 const n=await uiPrompt('Renommer le projet',{value:p.name});if(!n)return;
 p.name=n.trim();save();render();renderProjectsDialog();
}
function duplicateProject(id){
 const src=DB.projects.find(x=>x.id===id);if(!src)return;
 const c=clone(src);c.id=puid();c.role='owner';c.version=0;c.name='Copie de '+src.name;c.created=Date.now();
 c.procs.forEach(p=>{const o=p.id;p.id=uid();if(c.cur===o)c.cur=p.id});
 c.chats.forEach(h=>{const o=h.id;h.id=uid();if(c.curChat===o)c.curChat=h.id});
 DB.projects.push(c);save();renderProjectsDialog();toast('Projet dupliqué');return c;
}
async function deleteProject(id){
 const p=DB.projects.find(x=>x.id===id);if(!p)return;
 if(!isOwner(p))return toast('Seul le propriétaire peut supprimer le projet');
 if(DB.projects.length<2)return toast('Gardez au moins un projet');
 if(!await uiConfirm(`Le projet « ${p.name} » sera supprimé avec ses ${p.procs.length} procédure(s) et ses conversations. Cette action est définitive.`,{title:'Supprimer le projet ?',ok:'Supprimer',danger:true}))return;
 DB.projects=DB.projects.filter(x=>x.id!==id);
 if(DB.cur===id){DB.cur=DB.projects[0].id;resetView();fit();animate();if(typeof renderChat==='function')renderChat()}
 save();render();renderProjectsDialog();
}

/* ---------- Procédures ---------- */
function openProc(id){
 const pr=PR();if(!pr.procs.some(p=>p.id===id)||pr.cur===id)return;
 pr.cur=id;path=[];sel=null;linkFrom=null;undo=[];redo=[];save();go([]);
}
async function newProc(){
 const name=await uiPrompt('Nouvelle procédure',{message:'Donnez un nom à cette procédure.',placeholder:'Ex. Recouvrement forcé',ok:'Créer'});if(!name)return;
 snap();const p={id:uid(),name:name.trim(),nodes:[],edges:[]};PR().procs.push(p);PR().cur=p.id;save();go([]);
}
async function renameProc(id){
 const p=PR().procs.find(x=>x.id===id);if(!p)return;
 const n=await uiPrompt('Renommer la procédure',{value:p.name});if(!n)return;
 snap();p.name=n.trim();save();render();
}
function duplicateProc(id){
 const src=PR().procs.find(x=>x.id===id);if(!src)return;
 snap();const c=clone(src);c.id=uid();c.name='Copie de '+src.name;PR().procs.push(c);PR().cur=c.id;save();go([]);toast('Procédure dupliquée');
}
async function deleteProc(id){
 const pr=PR(),p=pr.procs.find(x=>x.id===id);if(!p)return;
 if(pr.procs.length<2)return toast('Gardez au moins une procédure dans le projet');
 if(!await uiConfirm(`La procédure « ${p.name} » et tout son contenu seront supprimés.`,{title:'Supprimer la procédure ?',ok:'Supprimer',danger:true}))return;
 snap();pr.procs=pr.procs.filter(x=>x.id!==id);
 if(pr.cur===id){pr.cur=pr.procs[0].id;path=[];sel=null;save();go([])}else{save();render()}
}
function copyProcTo(id){
 const src=PR().procs.find(x=>x.id===id);if(!src)return;
 const others=DB.projects.filter(p=>p.id!==PR().id&&p.role!=='viewer');
 if(!others.length)return toast('Créez d\'abord un autre projet');
 pickDialog('Copier « '+src.name+' » vers…',others.map(p=>({id:p.id,label:p.name,sub:p.procs.length+' procédure(s)'})),pid=>{
  const t=DB.projects.find(p=>p.id===pid);if(!t)return;
  const c=clone(src);c.id=uid();t.procs.push(c);save();toast(`Copié dans « ${t.name} »`);renderProjectsDialog();
 });
}
function addExampleProc(){
 snap();const p=seedProc();p.id=uid();p.name='Exemple – Province de l\'Ituri';PR().procs.push(p);PR().cur=p.id;save();go([]);
}

/* ---------- Conversations ---------- */
function switchChat(id){const pr=PR();if(pr.chats.some(c=>c.id===id)){pr.curChat=id;save();if(typeof renderChat==='function')renderChat()}}
function newChat(){
 const pr=PR();
 const empty=pr.chats.find(c=>!c.messages.length);
 if(empty){pr.curChat=empty.id}
 else{const c=newChatObj();pr.chats.unshift(c);pr.curChat=c.id}
 save();if(typeof renderChat==='function')renderChat();
}
async function renameChat(id){
 const c=PR().chats.find(x=>x.id===id);if(!c)return;
 const n=await uiPrompt('Renommer la conversation',{value:c.name});if(!n)return;
 c.name=n.trim();save();renderChat();
}
function duplicateChat(id){
 const src=PR().chats.find(x=>x.id===id);if(!src)return;
 const c=clone(src);c.id=uid();c.name='Copie de '+src.name;c.created=Date.now();c.updated=Date.now();
 c.messages.forEach(m=>{delete m._snap;if(m.status==='running')m.status='stopped'});
 PR().chats.unshift(c);PR().curChat=c.id;save();renderChat();toast('Conversation dupliquée');
}
async function deleteChat(id){
 const pr=PR(),c=pr.chats.find(x=>x.id===id);if(!c)return;
 if(typeof aiRunning!=='undefined'&&aiRunning&&aiRunning.chatId===id)return toast('Arrêtez d\'abord la réponse en cours');
 if(c.messages.length&&!await uiConfirm(`La conversation « ${c.name} » et ses messages seront supprimés.`,{title:'Supprimer la conversation ?',ok:'Supprimer',danger:true}))return;
 pr.chats=pr.chats.filter(x=>x.id!==id);
 if(!pr.chats.length)pr.chats.push(newChatObj());
 if(pr.curChat===id)pr.curChat=pr.chats[0].id;
 save();renderChat();
}

/* ---------- Rendu de la barre latérale ---------- */
function renderWorkspace(){
 const pr=PR();
 const nodes=pr.procs.reduce((s,p)=>s+p.nodes.length,0);
 $('#app').classList.toggle('viewer',pr.role==='viewer');setSync(SYNC.state);
 $('#projName').textContent=pr.name;
 $('#projMeta').textContent=`${pr.procs.length} procédure(s) · ${pr.chats.filter(c=>c.messages.length).length} conversation(s)`;
 $('#procList').innerHTML=pr.procs.map(p=>`<div class="item${p.id===pr.cur?' cur':''}" data-p="${p.id}" title="${esc(p.name)}">
  <span class="pi">${ic('flow',15)}</span><span class="t">${esc(p.name)}</span><span class="cnt">${p.nodes.length}</span>
  <span class="acts"><button class="ib sm" data-pa="ren" title="Renommer">${ic('edit',14)}</button><button class="ib sm" data-pa="dup" title="Dupliquer">${ic('copy',14)}</button><button class="ib sm" data-pa="cp" title="Copier vers un autre projet">${ic('swap',14)}</button><button class="ib sm" data-pa="del" title="Supprimer" style="color:var(--danger)">${ic('trash',14)}</button></span></div>`).join('');
}
$('#procList').addEventListener('click',e=>{
 const row=e.target.closest('[data-p]');if(!row)return;
 const id=row.dataset.p,b=e.target.closest('[data-pa]');
 if(!b){openProc(id);if(!wide())setPanel('l',false);return}
 const a=b.dataset.pa;
 if(a==='ren')renameProc(id);else if(a==='dup')duplicateProc(id);else if(a==='cp')copyProcTo(id);else if(a==='del')deleteProc(id);
});
$('#pNew').onclick=newProc;
$('#pExample').onclick=addExampleProc;

/* ---------- Boîte de dialogue « Projets » ---------- */
const projDlg=$('#projDlg');
function openProjects(){renderProjectsDialog();if(!projDlg.open)projDlg.showModal()}
function renderProjectsDialog(){
 const box=$('#projGrid');if(!box)return;
 box.innerHTML=DB.projects.map(p=>{
  const n=p.procs.reduce((s,x)=>s+x.nodes.length,0),chats=p.chats.filter(c=>c.messages.length).length;
  return `<div class="pcard${p.id===DB.cur?' cur':''}" data-pj="${p.id}">
   <div class="pc-top"><span class="pc-ic">${ic('folder',20)}</span><div class="pc-name">${esc(p.name)}${p.id===DB.cur?'<span class="pill">ouvert</span>':''}${p.role!=='owner'?`<span class="pill role">${p.role==='editor'?'éditeur':'lecteur'}</span>`:''}</div></div>
   <div class="pc-meta"><span>${p.procs.length} procédure(s)</span><span>${n} nœuds</span><span>${chats} conv.</span></div>
   <div class="pc-acts"><button class="btn sm primary" data-pja="open">Ouvrir</button>${p.role==='owner'?`<button class="ib sm" data-pja="share" title="Partager / gérer l'accès">${ic('users',15)}</button>`:''}<button class="ib sm" data-pja="ren" title="Renommer">${ic('edit',15)}</button><button class="ib sm" data-pja="dup" title="Dupliquer">${ic('copy',15)}</button><button class="ib sm" data-pja="del" title="Supprimer" style="color:var(--danger)">${ic('trash',15)}</button></div></div>`;
 }).join('');
}
$('#projGrid').addEventListener('click',e=>{
 const card=e.target.closest('[data-pj]');if(!card)return;
 const id=card.dataset.pj,b=e.target.closest('[data-pja]');
 const a=b?b.dataset.pja:'open';
 if(a==='open'){switchProject(id);projDlg.close()}
 else if(a==='share')openShare(id);
 else if(a==='ren')renameProject(id);else if(a==='dup')duplicateProject(id);else if(a==='del')deleteProject(id);
});
$('#projCreate').onclick=()=>{
 const inp=$('#projNameIn'),name=inp.value.trim();
 if(!name){inp.focus();return toast('Donnez un nom au projet')}
 createProject(name,$('#projModel').value);inp.value='';projDlg.close();
};
$('#projNameIn').addEventListener('keydown',e=>{if(e.key==='Enter')$('#projCreate').click()});
$('#projBtn').onclick=openProjects;
$('#projClose').onclick=()=>projDlg.close();

/* ---------- Sélecteur générique ---------- */
const pickDlg=$('#pickDlg');let pickCb=null;
function pickDialog(title,options,cb){
 $('#pickTitle').textContent=title;pickCb=cb;
 $('#pickList').innerHTML=options.map(o=>`<button class="pick-item" data-pk="${o.id}"><b>${esc(o.label)}</b>${o.sub?`<small>${esc(o.sub)}</small>`:''}</button>`).join('');
 pickDlg.showModal();
}
$('#pickList').addEventListener('click',e=>{const b=e.target.closest('[data-pk]');if(!b)return;pickDlg.close();if(pickCb)pickCb(b.dataset.pk)});
$('#pickClose').onclick=()=>pickDlg.close();
