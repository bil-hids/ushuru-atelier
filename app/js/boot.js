/* ============ Démarrage ============ */
hydrateIcons();
{
 let th;try{th=localStorage.getItem(THEME_KEY)}catch(e){}
 setTheme(th||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
}
renderLegend();

/* Clés d'IA saisies dans l'ancienne version (stockées dans le navigateur) : on propose de les confier au serveur */
async function offerLegacyKeys(){
 let old=null;try{old=JSON.parse(localStorage.getItem('procgraph.llm'))}catch(e){}
 if(!old||!old.providers)return;
 const withKey=Object.entries(old.providers).filter(([id,c])=>c&&c.key&&LLM.providers&&LLM.providers[id]&&!LLM.providers[id].hasKey);
 if(!withKey.length)return;
 if(!await uiConfirm('Des clés d\'API d\'IA sont enregistrées dans ce navigateur (ancienne version). Elles seront transférées, chiffrées, vers le serveur puis effacées d\'ici.',{title:'Transférer les clés d\'API ?',ok:'Transférer'}))return;
 const providers={};withKey.forEach(([id,c])=>{providers[id]={key:c.key,model:c.model||'',base:c.base||''}});
 const patch={providers};if(old.active&&LLM.providers[old.active])patch.active=old.active;
 if(await adminSaveLlm(patch)){try{localStorage.removeItem('procgraph.llm')}catch(e){}toast('Clés transférées vers le serveur')}
}

async function startApp(user){
 AUTH.user=user;hideAuth();renderUserMenu();startPresence();
 let ws;
 try{ws=await api('GET','/workspace')}catch(e){AUTH.user=null;return showAuth('login',e.message)}
 DB={v:3,cur:null,projects:ws.projects};
 // anciennes données du navigateur (avant le serveur) : proposition d'import
 if(!DB.projects.length){
  const legacy=load();
  if(legacy&&await uiConfirm('Des projets enregistrés dans ce navigateur ont été trouvés. Ils seront copiés dans votre espace sur le serveur.',{title:'Importer vos anciens projets ?',ok:'Importer'})){
   DB=legacy;DB.projects.forEach(p=>{p.id=puid();p.role='owner';p.version=0});
   try{localStorage.setItem(KEY+'.migrated',localStorage.getItem(KEY));localStorage.removeItem(KEY)}catch(e){}
  }
 }
 ensureWorkspace(user.role==='admin');
 DB.projects.forEach(p=>{p.curChat=p.chats[0]&&p.chats[0].id});
 let pref=null;try{pref=localStorage.getItem('procgraph.cur.'+user.id)}catch(e){}
 DB.cur=DB.projects.some(p=>p.id===pref)?pref:DB.projects[0].id;
 syncMark();
 DB.projects.forEach(p=>{if(!(p.version>0)){syncSoon()}});
 await loadLlmConfig();
 if(user.role==='admin')await offerLegacyKeys();
 $('#aiSet').hidden=user.role!=='admin';
 resetView();
 if(wide())app.classList.add('lo','ro');
 showRightTab('insp',false);
 fit();render();animate();renderChat();setSync('ok');startPolling();
}

(async()=>{
 let me;
 try{me=await api('GET','/auth/me')}catch(e){return showAuth('login',e.message)}
 SIGNUP=me.signup!==false;
 if(!me.user)return showAuth(me.needsSetup?'setup':'login');
 await startApp(me.user);
})();
