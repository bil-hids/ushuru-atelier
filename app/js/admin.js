/* ============================================================
   Connexion, menu utilisateur, administration des comptes, journal, partage de projets
   ============================================================ */
const authView=$('#authView');
function hideAuth(){authView.hidden=true;document.body.classList.remove('locked')}
let SIGNUP=true;
function showAuth(mode,msg){
 document.body.classList.add('locked');authView.hidden=false;
 const setup=mode==='setup',reg=mode==='register',create=setup||reg;
 authView.querySelector('.auth-card').innerHTML=`
  <div class="auth-logo"><span class="logo" data-ic="flow"></span><div><b>Atelier de procédures</b><small>Graphes fiscaux imbriqués</small></div></div>
  <h2>${setup?'Première installation':reg?'Créer un compte':'Connexion'}</h2>
  <p class="hint">${setup?'Créez le compte administrateur. Il pourra configurer l\'assistant IA et gérer les comptes.':reg?'Votre espace est privé : vos projets et vos conversations ne sont visibles que par vous, sauf si vous les partagez.':'Connectez-vous pour retrouver vos projets.'}</p>
  <form id="authForm" autocomplete="on">
   ${create?'<div class="field"><label>Nom</label><input class="in" id="auName" autocomplete="name" required placeholder="Votre nom"></div>':''}
   <div class="field"><label>Adresse e-mail</label><input class="in" id="auMail" type="email" autocomplete="username" required></div>
   <div class="field"><label>Mot de passe${create?' (10 caractères minimum)':''}</label><input class="in" id="auPass" type="password" autocomplete="${create?'new-password':'current-password'}" required minlength="${create?10:1}"></div>
   <div class="auth-err" id="auErr" ${msg?'':'hidden'}>${esc(msg||'')}</div>
   <button class="btn primary block" id="auGo" type="submit">${setup?'Créer le compte administrateur':reg?'Créer mon compte':'Se connecter'}</button>
  </form>
  ${setup||!SIGNUP&&!reg?'':`<p class="auth-alt">${reg?'Vous avez déjà un compte ?':'Pas encore de compte ?'} <a href="#" id="auSwitch">${reg?'Se connecter':'Créer un compte'}</a></p>`}`;
 hydrateIcons(authView);
 const sw=$('#auSwitch');if(sw)sw.onclick=e=>{e.preventDefault();showAuth(reg?'login':'register')};
 $('#authForm').onsubmit=async e=>{
  e.preventDefault();const b=$('#auGo');b.disabled=true;$('#auErr').hidden=true;
  try{
   const r=await api('POST',setup?'/auth/setup':reg?'/auth/register':'/auth/login',{email:$('#auMail').value,password:$('#auPass').value,name:create?$('#auName').value:undefined});
   await startApp(r.user);
  }catch(err){$('#auErr').textContent=err.message;$('#auErr').hidden=false;b.disabled=false}
 };
 setTimeout(()=>{const f=$(create?'#auName':'#auMail');if(f)f.focus()},50);
}
function sessionExpired(){
 AUTH.user=null;clearTimeout(SYNC.timer);clearInterval(SYNC.poll);stopPresence();
 showAuth('login','Votre session a expiré : reconnectez-vous. Les modifications non enregistrées sont perdues.');
}

/* ---------- Menu utilisateur ---------- */
function renderUserMenu(){
 const u=AUTH.user;if(!u)return;
 const ini=u.name.split(/\s+/).map(s=>s[0]).slice(0,2).join('').toUpperCase();
 $('#bUser').title=u.name;$('#bUser').innerHTML=`<span class="avatar-sm">${esc(ini)}</span>`;
 $('#mUser').innerHTML=`<div class="mu-head"><b>${esc(u.name)}</b><small>${esc(u.email)}</small><span class="pill" style="margin:6px 0 0">${u.role==='admin'?'Administrateur':'Utilisateur'}</span></div><hr>
  <button data-u="pw">${ic('edit')}<div>Mon mot de passe</div></button>
  ${u.role==='admin'?`<button data-u="admin">${ic('users')}<div>Utilisateurs et journal<small>Comptes, rôles, activité</small></div></button><button data-u="llm">${ic('sparkle')}<div>Réglages de l'IA<small>Fournisseur, clés, modèle</small></div></button>`:''}
  <hr><button data-u="out">${ic('logout')}<div>Se déconnecter</div></button>`;
}
$('#bUser').onclick=e=>{e.stopPropagation();$('#mUser').hidden=!$('#mUser').hidden};
document.addEventListener('click',e=>{if(!e.target.closest('#mUser,#bUser'))$('#mUser').hidden=true});
$('#mUser').addEventListener('click',async e=>{
 const b=e.target.closest('[data-u]');if(!b)return;$('#mUser').hidden=true;
 const a=b.dataset.u;
 if(a==='pw'){$('#acctMsg').textContent='';$('#acctOld').value=$('#acctNew').value='';$('#acctDlg').showModal()}
 else if(a==='admin')openAdmin();
 else if(a==='llm')openLlmSettings();
 else if(a==='out')doLogout();
});
async function doLogout(){
  if(['pending','saving','error'].includes(SYNC.state)&&!await uiConfirm('Des modifications ne sont pas encore enregistrées sur le serveur. Elles seront perdues si vous vous déconnectez maintenant.',{title:'Se déconnecter quand même ?',ok:'Se déconnecter',danger:true}))return;
  try{await api('POST','/auth/logout',{})}catch(e){}
  location.reload();
}
$('#bLogout').onclick=doLogout;
$('#acctClose').onclick=()=>$('#acctDlg').close();
$('#acctForm').onsubmit=async e=>{
 e.preventDefault();const m=$('#acctMsg');m.className='status';m.textContent='';
 try{await api('POST','/auth/password',{oldPassword:$('#acctOld').value,newPassword:$('#acctNew').value});m.className='status ok';m.textContent='Mot de passe modifié. Vos autres sessions sont fermées.';$('#acctOld').value=$('#acctNew').value=''}
 catch(err){m.className='status ko';m.textContent=err.message}
};

/* ---------- Administration ---------- */
const adminDlg=$('#adminDlg');let adminTab='users',adminUsers=[],resetFor=null;
async function openAdmin(){adminTab='users';adminDlg.showModal();await renderAdmin()}
async function renderAdmin(){
 document.querySelectorAll('[data-at]').forEach(b=>b.classList.toggle('on',b.dataset.at===adminTab));
 const box=$('#adminBody');
 try{
  if(adminTab==='users'){
   adminUsers=(await api('GET','/users')).users;
   box.innerHTML=`<div class="tbl">${adminUsers.map(u=>`<div class="trow${u.active?'':' off'}" data-uid="${u.id}">
     <div class="tc-main"><b>${esc(u.name)}</b><small>${esc(u.email)}${u.last_login?' · dernière connexion '+new Date(u.last_login).toLocaleDateString('fr-FR'):' · jamais connecté'}</small></div>
     <select class="in sm" data-uf="role" ${u.id===AUTH.user.id?'disabled':''}><option value="user"${u.role==='user'?' selected':''}>Utilisateur</option><option value="admin"${u.role==='admin'?' selected':''}>Administrateur</option></select>
     ${resetFor===u.id?`<input class="in sm" id="rpIn" type="password" placeholder="Nouveau mot de passe" autocomplete="new-password"><button class="btn sm primary" data-ua="rpok">OK</button>`:`<button class="btn sm" data-ua="rp">Mot de passe</button>`}
     ${u.id===AUTH.user.id?'':`<button class="btn sm ${u.active?'danger':''}" data-ua="toggle">${u.active?'Désactiver':'Réactiver'}</button>`}</div>`).join('')}</div>
    <form class="projnew" id="uNew"><b>Nouveau compte</b>
     <div class="grid2"><input class="in" id="unName" placeholder="Nom" required><input class="in" id="unMail" type="email" placeholder="Adresse e-mail" required></div>
     <div class="grid2"><input class="in" id="unPass" type="password" placeholder="Mot de passe provisoire (10 car. min.)" required minlength="10" autocomplete="new-password"><select class="in" id="unRole"><option value="user">Utilisateur</option><option value="admin">Administrateur</option></select></div>
     <div class="status" id="unMsg"></div><button class="btn primary" type="submit"><span>${ic('plus')}</span>Créer le compte</button>
     <p class="hint" style="margin:0">Donnez ensuite l'accès aux projets depuis le bouton Partager du projet (rôles : propriétaire, éditeur, lecteur).</p></form>`;
  }else{
   const ev=(await api('GET','/audit')).events;
   const lab={login:'Connexion',setup:'Installation','project.create':'Projet créé','project.save':'Projet enregistré','project.delete':'Projet supprimé','member.set':'Accès accordé','member.remove':'Accès retiré','user.create':'Compte créé','user.update':'Compte modifié','password.change':'Mot de passe changé','llm.config':'Réglage IA modifié','ia.call':'Appel assistant IA'};
   box.innerHTML=`<div class="tbl">${ev.map(x=>`<div class="trow"><div class="tc-main"><b>${esc(lab[x.action]||x.action)}${x.project?' · '+esc(x.project):''}</b><small>${esc(x.user_email||'—')} · ${new Date(x.ts).toLocaleString('fr-FR')}${x.detail&&Object.keys(x.detail).length?' · '+esc(JSON.stringify(x.detail).slice(0,120)):''}</small></div></div>`).join('')||'<p class="hint" style="padding:16px">Aucune activité.</p>'}</div>`;
  }
 }catch(e){box.innerHTML=`<p class="auth-err" style="margin:16px">${esc(e.message)}</p>`}
}
document.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{adminTab=b.dataset.at;renderAdmin()});
$('#adminClose').onclick=()=>adminDlg.close();
$('#adminBody').addEventListener('change',async e=>{
 const row=e.target.closest('[data-uid]');if(!row||e.target.dataset.uf!=='role')return;
 try{await api('PATCH','/users/'+row.dataset.uid,{role:e.target.value});toast('Rôle modifié')}catch(err){toast(err.message)}renderAdmin();
});
$('#adminBody').addEventListener('click',async e=>{
 const b=e.target.closest('[data-ua]'),row=e.target.closest('[data-uid]');if(!b||!row)return;
 const id=row.dataset.uid,a=b.dataset.ua;
 try{
  if(a==='rp'){resetFor=id;return renderAdmin()}
  if(a==='rpok'){await api('PATCH','/users/'+id,{password:$('#rpIn').value});resetFor=null;toast('Mot de passe réinitialisé : les sessions de cet utilisateur sont fermées')}
  if(a==='toggle'){const u=adminUsers.find(x=>x.id===id);if(u.active&&!await uiConfirm('Ce compte sera déconnecté immédiatement et ne pourra plus se connecter.',{title:'Désactiver ce compte ?',ok:'Désactiver',danger:true}))return;await api('PATCH','/users/'+id,{active:!u.active})}
 }catch(err){toast(err.message)}
 renderAdmin();
});
$('#adminBody').addEventListener('submit',async e=>{
 if(e.target.id!=='uNew')return;e.preventDefault();
 const m=$('#unMsg');m.className='status';m.textContent='';
 try{await api('POST','/users',{name:$('#unName').value,email:$('#unMail').value,password:$('#unPass').value,role:$('#unRole').value});toast('Compte créé');renderAdmin()}
 catch(err){m.className='status ko';m.textContent=err.message}
});

/* ---------- Partage d'un projet ---------- */
const shareDlg=$('#shareDlg');let shareId=null;
async function openShare(id){
 const p=DB.projects.find(x=>x.id===id);if(!p)return;
 shareId=id;$('#shareTitle').textContent='Accès au projet « '+p.name+' »';shareDlg.showModal();await renderShare();
}
const ROLE_LAB={owner:'Propriétaire',editor:'Éditeur',viewer:'Lecteur'};
async function renderShare(){
 const box=$('#shareList');
 try{
  const ms=(await api('GET','/projects/'+shareId+'/members')).members;
  box.innerHTML=ms.map(m=>`<div class="trow" data-mid="${m.id}"><div class="tc-main"><b>${esc(m.name)}${m.id===AUTH.user.id?' (vous)':''}</b><small>${esc(m.email)}</small></div>
   <select class="in sm" data-mr>${Object.entries(ROLE_LAB).map(([k,v])=>`<option value="${k}"${m.role===k?' selected':''}>${v}</option>`).join('')}</select>
   <button class="ib sm" data-mx title="Retirer l'accès" style="color:var(--danger)">${ic('x',15)}</button></div>`).join('');
 }catch(e){box.innerHTML=`<p class="auth-err" style="margin:12px">${esc(e.message)}</p>`}
}
$('#shareList').addEventListener('change',async e=>{
 const row=e.target.closest('[data-mid]');if(!row||!e.target.matches('[data-mr]'))return;
 const mail=(await api('GET','/projects/'+shareId+'/members')).members.find(m=>m.id===row.dataset.mid);
 try{await api('PUT','/projects/'+shareId+'/members',{email:mail.email,role:e.target.value});toast('Rôle modifié')}catch(err){toast(err.message)}renderShare();
});
$('#shareList').addEventListener('click',async e=>{
 const row=e.target.closest('[data-mid]');if(!row||!e.target.closest('[data-mx]'))return;
 if(!await uiConfirm('Cette personne ne pourra plus ouvrir ce projet.',{title:'Retirer l\'accès ?',ok:'Retirer',danger:true}))return;
 try{await api('DELETE','/projects/'+shareId+'/members/'+row.dataset.mid);toast('Accès retiré')}catch(err){toast(err.message)}renderShare();
});
$('#shareForm').onsubmit=async e=>{
 e.preventDefault();const m=$('#shareMsg');m.className='status';m.textContent='';
 try{await api('PUT','/projects/'+shareId+'/members',{email:$('#shareMail').value,role:$('#shareRole').value});$('#shareMail').value='';toast('Accès accordé');renderShare()}
 catch(err){m.className='status ko';m.textContent=err.message}
};
$('#shareClose').onclick=()=>shareDlg.close();

/* ---------- Personnes connectées (mise à jour en temps réel, toutes les 15 s) ---------- */
let presTimer=null,presUsers=[];
async function presTick(){
 if(!AUTH.user||document.hidden)return;
 try{
  const r=await api('GET','/presence');
  presUsers=r.users||[];
  const el=$('#presence');el.hidden=false;el.classList.toggle('adm',!!r.users);
  $('#presN').textContent=r.online;
  el.title=r.users?'En ligne : '+r.users.map(u=>u.name).join(', '):(r.online>1?r.online+' personnes connectées':'Vous êtes seul en ligne');
 }catch(e){}
}
function startPresence(){stopPresence();presTick();presTimer=setInterval(presTick,15000)}
function stopPresence(){clearInterval(presTimer);presTimer=null;const el=$('#presence');if(el)el.hidden=true}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&AUTH.user)presTick()});
$('#presence').addEventListener('click',()=>{
 if(!presUsers.length)return;
 uiConfirm(presUsers.map(u=>`${u.name} (${u.email})${u.role==='admin'?' · administrateur':''}`).join('\n'),{title:presUsers.length+' personne'+(presUsers.length>1?'s':'')+' en ligne',ok:'Fermer',cancel:'Actualiser'}).then(ok=>{if(!ok)presTick()});
});
