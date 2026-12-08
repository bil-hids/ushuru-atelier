/* ============================================================
   Synchronisation avec PostgreSQL (via le serveur)
   - save() planifie un enregistrement différé (900 ms) des projets modifiés ;
   - chaque projet porte un numéro de version : si quelqu'un d'autre l'a modifié, on recharge ;
   - une actualisation périodique récupère les modifications des collègues.
   ============================================================ */
const SYNC={timer:null,busy:false,state:'ok',known:new Set(),sig:{},csig:{},poll:null,retry:null};
const projSig=p=>JSON.stringify([p.name,p.desc||'',p.cur,p.procs.map(x=>[x.id,x.name,x.nodes,x.edges])]);
const chatSig=p=>JSON.stringify(p.chats.map(c=>[c.id,c.name,c.messages]));
function setSync(st,extra){
 SYNC.state=st;
 const el=$('#syncState');if(!el)return;
 const ro=typeof canEdit==='function'&&DB&&DB.projects&&!canEdit();
 const txt=st==='ok'?(ro?'Lecture seule':'Enregistré'):st==='pending'?'Modifications…':st==='saving'?'Enregistrement…':(extra||'Hors ligne');
 el.className='sync '+(ro&&st==='ok'?'ro':st);el.textContent=txt;el.title=st==='error'?'Nouvel essai automatique…':'Les données sont enregistrées dans la base PostgreSQL du serveur';
}
/* À appeler après un chargement depuis le serveur : l'état local = l'état serveur */
function syncMark(){
 SYNC.known=new Set(DB.projects.filter(p=>p.version>0).map(p=>p.id));
 DB.projects.forEach(p=>{if(p.version>0){SYNC.sig[p.id]=projSig(p);SYNC.csig[p.id]=chatSig(p)}});
}
function syncSoon(){
 if(!AUTH.user)return;
 if(SYNC.state!=='saving')setSync('pending');
 clearTimeout(SYNC.timer);SYNC.timer=setTimeout(syncFlush,900);
}
async function syncFlush(){
 if(!AUTH.user)return;
 if(SYNC.busy){clearTimeout(SYNC.timer);SYNC.timer=setTimeout(syncFlush,400);return}
 SYNC.busy=true;setSync('saving');
 try{
  for(const id of [...SYNC.known]){
   if(!DB.projects.some(p=>p.id===id)){await api('DELETE','/projects/'+id);SYNC.known.delete(id);delete SYNC.sig[id];delete SYNC.csig[id]}
  }
  for(const p of [...DB.projects]){
   const body=()=>({name:p.name,desc:p.desc||'',cur:p.cur,procs:p.procs.map(x=>({id:x.id,name:x.name,nodes:x.nodes,edges:x.edges}))});
   if(!SYNC.known.has(p.id)){
    const ps=projSig(p),cs=chatSig(p);
    const r=await api('POST','/projects',{id:p.id,...body(),chats:p.chats});
    p.version=r.version;p.role='owner';SYNC.known.add(p.id);SYNC.sig[p.id]=ps;SYNC.csig[p.id]=cs;continue;
   }
   if(p.role!=='viewer'){
    const ps=projSig(p);
    if(ps!==SYNC.sig[p.id]){const r=await api('PUT','/projects/'+p.id,{baseVersion:p.version,...body()});p.version=r.version;SYNC.sig[p.id]=ps}
   }
   if(!(typeof aiRunning!=='undefined'&&aiRunning)){
    const cs=chatSig(p);
    if(cs!==SYNC.csig[p.id]){await api('PUT','/projects/'+p.id+'/chats',{chats:p.chats});SYNC.csig[p.id]=cs}
   }
  }
  SYNC.busy=false;setSync('ok');
 }catch(e){
  SYNC.busy=false;
  if(e.status===409){toast('Ce projet a été modifié par quelqu\'un d\'autre : version à jour rechargée');await reloadFromServer(true);return}
  if(e.status===401)return;
  setSync('error',e.status===403?'Refusé : '+e.message:'Hors ligne');
  clearTimeout(SYNC.retry);SYNC.retry=setTimeout(syncFlush,e.status===403?30000:5000);
  if(e.status===403||e.status===404)reloadFromServer(true);
 }
}
/* Recharge tout depuis le serveur (conflit, ou nouveaux projets partagés) */
async function reloadFromServer(force){
 let ws;try{ws=await api('GET','/workspace')}catch(e){return}
 const curId=DB.cur,keepChats=new Map(DB.projects.map(p=>[p.id,p]));
 ws.projects.forEach(p=>{
  const old=keepChats.get(p.id);
  if(old&&!force){p.chats=old.chats;p.curChat=old.curChat}
  if(old&&old.curChat&&p.chats.some(c=>c.id===old.curChat))p.curChat=old.curChat;
 });
 DB.projects=ws.projects;
 ensureWorkspace();
 DB.cur=DB.projects.some(p=>p.id===curId)?curId:DB.projects[0].id;
 syncMark();resetView();fit();render();animate();renderChat();setSync('ok');
}
/* Actualisation périodique : on intègre les changements des collègues quand on n'a rien en attente */
async function syncPoll(){
 if(!AUTH.user||document.hidden||SYNC.busy||SYNC.state!=='ok'||(typeof aiRunning!=='undefined'&&aiRunning))return;
 let ws;try{ws=await api('GET','/workspace')}catch(e){return}
 if(SYNC.busy||SYNC.state!=='ok')return;
 let changed=false,curChanged=false;
 const byId=new Map(DB.projects.map(p=>[p.id,p]));
 ws.projects.forEach(sp=>{
  const lp=byId.get(sp.id);
  if(!lp){sp.curChat=sp.chats[0]&&sp.chats[0].id;DB.projects.push(sp);changed=true;return}
  if(sp.version>lp.version&&projSig(lp)===SYNC.sig[lp.id]){
   lp.name=sp.name;lp.desc=sp.desc;lp.procs=sp.procs;lp.cur=sp.cur;lp.version=sp.version;lp.role=sp.role;
   SYNC.sig[lp.id]=projSig(lp);changed=true;if(lp.id===DB.cur)curChanged=true;
  }else if(sp.role!==lp.role){lp.role=sp.role;changed=true}
 });
 const ids=new Set(ws.projects.map(p=>p.id));
 DB.projects=DB.projects.filter(p=>{const keep=ids.has(p.id)||!SYNC.known.has(p.id);if(!keep){changed=true;SYNC.known.delete(p.id)}return keep});
 if(!DB.projects.length){ensureWorkspace();syncSoon()}
 if(!DB.projects.some(p=>p.id===DB.cur)){DB.cur=DB.projects[0].id;curChanged=true}
 ensureWorkspace();syncMark2();
 if(changed){
  if(curChanged){const pr=PR();path=path.filter(id=>nodeById(id));if(sel&&sel.k==='n'&&!nodeById(sel.id))sel=null;if(!pr.procs.some(p=>p.id===pr.cur))pr.cur=pr.procs[0].id;toast('Projet mis à jour par un collègue')}
  render();if(typeof renderChat==='function')renderChat();setSync('ok');
 }
}
function syncMark2(){DB.projects.forEach(p=>{if(p.version>0&&!(p.id in SYNC.sig)){SYNC.sig[p.id]=projSig(p);SYNC.csig[p.id]=chatSig(p);SYNC.known.add(p.id)}})}
function startPolling(){clearInterval(SYNC.poll);SYNC.poll=setInterval(syncPoll,45000)}
addEventListener('beforeunload',e=>{if(AUTH.user&&['pending','saving','error'].includes(SYNC.state)){e.preventDefault();e.returnValue=''}});
addEventListener('online',()=>{if(AUTH.user&&SYNC.state==='error')syncFlush()});
