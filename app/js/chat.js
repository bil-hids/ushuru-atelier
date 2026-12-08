/* ============================================================
   Assistant IA : bouton flottant, panneau de chat, conversations, trace ReAct, réglages du fournisseur
   ============================================================ */
let aiRunning=null;               // {ac, chatId, msg} pendant une réponse
const AI_SNAPS={};                 // msg.id -> instantané d'avant les modifications (en mémoire seulement)
let rtab='insp';

/* ---------- Onglets du panneau de droite ---------- */
function showRightTab(t,open=true){
 rtab=t;
 app.classList.toggle('ai',t==='ai');
 $('#insp').hidden=t!=='insp';$('#aiPane').hidden=t!=='ai';
 document.querySelectorAll('[data-rt]').forEach(b=>b.classList.toggle('on',b.dataset.rt===t));
 if(open&&!app.classList.contains('ro'))setPanel('r',true);
 updateFab();
 if(t==='ai'){renderChat();setTimeout(()=>{const i=$('#aiInput');if(i&&wide())i.focus()},60)}
}
function updateFab(){$('#fab').hidden=app.classList.contains('ro')&&rtab==='ai'}
document.querySelectorAll('[data-rt]').forEach(b=>b.onclick=()=>showRightTab(b.dataset.rt));
$('#fab').onclick=()=>showRightTab('ai');
new MutationObserver(updateFab).observe(app,{attributes:true,attributeFilter:['class']});

/* ---------- Markdown léger ---------- */
function aiMd(t){
 let s=esc(t);
 s=s.replace(/```([\s\S]*?)```/g,(m,c)=>`<pre>${c.trim()}</pre>`)
  .replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>');
 const out=[];let list=null;
 s.split('\n').forEach(l=>{
  const m=l.match(/^\s*([-*•]|\d+[.)])\s+(.*)$/);
  if(m){const tag=/\d/.test(m[1])?'ol':'ul';if(list!==tag){if(list)out.push(`</${list}>`);list=tag;out.push(`<${tag}>`)}out.push(`<li>${m[2]}</li>`)}
  else{if(list){out.push(`</${list}>`);list=null}if(l.trim())out.push(`<p>${l}</p>`)}
 });
 if(list)out.push(`</${list}>`);
 return out.join('');
}

/* ---------- Rendu du chat ---------- */
const SUGGESTIONS=[
 'Résume la procédure en quelques lignes.',
 'Détaille l\'étape sélectionnée avec ses sous-étapes.',
 'Ajoute une étape de contrôle avant l\'AMR.',
 'Crée une nouvelle procédure pour la taxe de ...'
];
function stepHTML(s){
 let a=s.args||'';if(a.length>170)a=a.slice(0,170)+'…';
 return `<div class="st${s.ok?'':' ko'}">${s.thought?`<div class="th">${ic('think',14)}<span>${esc(s.thought)}</span></div>`:''}<div class="ac"><span class="tool ${s.kind}">${esc(s.label)}</span><code title="${esc(s.args||'')}">${esc(a)}</code></div><div class="ob">${s.ok?ic('check',14):ic('x',14)}<span>${esc(s.observation||'')}</span></div></div>`;
}
function msgHTML(m,i){
 if(m.role==='user')return `<div class="msg user"><div class="bubble">${esc(m.content).replace(/\n/g,'<br>')}</div></div>`;
 const running=m.status==='running',steps=m.steps||[];
 let h='<div class="msg ai"><div class="avatar">'+ic('sparkle',16)+'</div><div class="body">';
 if(steps.length||running){
  h+=`<details class="trace"${running?' open':''}><summary>${running?'<span class="spin"></span>Raisonnement en cours':ic('think',14)+'Raisonnement'} · ${steps.length} action${steps.length>1?'s':''}</summary>${steps.map(stepHTML).join('')}${running?`<div class="st cur"><span class="spin"></span>${m.current?esc(m.current)+'…':(m.pending?esc(m.pending):'Réflexion…')}</div>`:''}</details>`;
 }
 if(m.error)h+=`<div class="aerr">${ic('x',15)}<div>${esc(m.error)}${/réglages|configur|clé/i.test(m.error)?'<br><button class="btn sm" data-ai="settings">Ouvrir les réglages</button>':''}</div></div>`;
 if(m.content)h+=`<div class="answer">${aiMd(m.content)}</div>`;
 else if(running&&!steps.length&&!m.current)h+='<div class="typing"><i></i><i></i><i></i></div>';
 if(m.status==='stopped')h+='<div class="note">Réponse arrêtée.</div>';
 if(m.changes&&!running){
  const has=AI_SNAPS[m.id];
  h+=`<div class="chg">${ic('edit',14)}<span>${m.changes} modification${m.changes>1?'s':''} appliquée${m.changes>1?'s':''}</span>${m.undone?'<em>annulées</em>':(has?`<button class="lk" data-ai="undo" data-i="${i}">Annuler</button>`:'')}</div>`;
 }
 if(m.model&&!running)h+=`<div class="meta">${esc(m.model)}</div>`;
 return h+'</div></div>';
}
function renderCtx(){
 const el=$('#aiCtx');if(!el||!PR())return;
 const chips=[`<span class="cx">${ic('flow',13)}${esc(P().name)}</span>`];
 if(path.length&&nodeById(curParent()))chips.push(`<span class="cx">${ic('layers',13)}${esc(nodeById(curParent()).label)}</span>`);
 if(sel&&sel.k==='n'&&nodeById(sel.id))chips.push(`<span class="cx on">${ic('edit',13)}${esc(nodeById(sel.id).label)}</span>`);
 el.innerHTML=chips.join('');
}
function renderChat(){
 const pane=$('#aiPane');if(!pane)return;
 const ch=curChat();
 $('#aiConvName').textContent=ch.name;
 const ready=llmReady();
 $('#aiModelBtn').innerHTML=`<span class="pv-dot ${ready?'ok':''}"></span><span>${ready?esc(llmLabel()):'Choisir un modèle'}</span>${ic('chevd',14)}`;
 const box=$('#aiMsgs');
 const near=box.scrollHeight-box.scrollTop-box.clientHeight<80;
 if(!ch.messages.length){
  box.innerHTML=`<div class="ai-empty"><div class="ai-orb">${ic('sparkle',26)}</div><h3>Assistant de procédures</h3><p>Décrivez ce que vous voulez : je lis le schéma, puis je l'édite à votre place — étapes, liens, délais, sous-branches.</p>
  ${ready?'':`<div class="warn">Aucun modèle d'IA configuré. <button class="btn sm primary" data-ai="settings">Configurer un modèle</button></div>`}
  <div class="sugg">${SUGGESTIONS.map(s=>`<button data-sg="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
 }else{
  box.innerHTML=ch.messages.map(msgHTML).join('');
  if(near||aiRunning)box.scrollTop=box.scrollHeight;
 }
 const run=!!aiRunning;
 $('#aiSend').hidden=run;$('#aiStop').hidden=!run;
 $('#aiInput').disabled=false;
 renderCtx();
}
$('#aiMsgs').addEventListener('click',e=>{
 const sg=e.target.closest('[data-sg]');if(sg){const i=$('#aiInput');i.value=sg.dataset.sg;i.focus();autosize();return}
 const b=e.target.closest('[data-ai]');if(!b)return;
 if(b.dataset.ai==='settings')openLlmSettings();
 else if(b.dataset.ai==='undo'){
  const m=curChat().messages[+b.dataset.i];if(!m||!AI_SNAPS[m.id])return;
  restoreState(AI_SNAPS[m.id]);m.undone=true;save();renderChat();toast('Modifications annulées');
 }
});
function autosize(){const t=$('#aiInput');t.style.height='auto';t.style.height=Math.min(160,t.scrollHeight)+'px'}
$('#aiInput').addEventListener('input',autosize);
$('#aiInput').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendChat()}
});
$('#aiSend').onclick=sendChat;
$('#aiStop').onclick=()=>{if(aiRunning)aiRunning.ac.abort()};

/* ---------- Envoi / boucle ReAct ---------- */
function aiHistory(ch){
 const out=[];
 ch.messages.slice(-30).forEach(m=>{
  const text=m.role==='user'?m.content:m.content;
  if(!text||(m.role==='assistant'&&m.status==='running'))return;
  const last=out[out.length-1];
  if(last&&last.role===m.role)last.text+='\n\n'+text;else out.push({role:m.role,text});
 });
 while(out.length&&out[0].role!=='user')out.shift();
 return out.slice(-16);
}
async function sendChat(){
 if(aiRunning)return;
 const ta=$('#aiInput'),text=ta.value.trim();if(!text)return;
 if(!llmReady()){openLlmSettings();return toast('Configurez d\'abord un modèle d\'IA')}
 if(!canEdit())return toast('Lecture seule : vous ne pouvez pas modifier ce projet');
 const ch=curChat(),history=aiHistory(ch);
 AI_PROJECT=PR().id;
 ta.value='';autosize();
 ch.messages.push({role:'user',content:text,ts:Date.now()});
 const msg={id:uid(),role:'assistant',content:'',steps:[],status:'running',changes:0,ts:Date.now(),model:llmLabel()};
 ch.messages.push(msg);
 if(ch.name===DEFAULT_CHAT)ch.name=text.length>48?text.slice(0,47)+'…':text;
 ch.updated=Date.now();save();
 const ac=new AbortController();aiRunning={ac,chatId:ch.id,msg};
 renderChat();
 const ctx={changes:0,snap:null,focusId:null};
 const live=()=>{if(curChat().id===ch.id)renderChat()};
 const out=await ReAct.run({
  system:AI_SYSTEM+aiContextBlock(),history,userText:text,tools:AI_TOOLS,ctx,signal:ac.signal,
  listener:{
   onThought:(i,t)=>{msg.pending=t;live()},
   onAction:(i,tool)=>{msg.current=tool.label;live()},
   onObservation:s=>{msg.steps.push({...s,argsObj:undefined});msg.current='';msg.pending='';save();live()}
  }
 });
 msg.current='';msg.pending='';
 msg.changes=ctx.changes;
 if(ctx.snap)AI_SNAPS[msg.id]=ctx.snap;
 msg.model=llmLabel();
 if(out.status==='ABORTED'){msg.status='stopped';msg.content=out.text&&out.text!=='Terminé.'?out.text:''}
 else if(out.status==='ERROR'){msg.status='error';msg.error=out.error||'Erreur du modèle.'}
 else{msg.status='done';msg.content=out.text||'Terminé.'}
 ch.updated=Date.now();
 aiRunning=null;AI_PROJECT=null;
 if(ctx.focusId&&nodeById(ctx.focusId))focusNode(ctx.focusId,true);
 save();render();renderChat();
}

/* ---------- Conversations ---------- */
function fmtDate(ts){
 const d=new Date(ts),n=new Date(),days=Math.floor((n.setHours(0,0,0,0)-new Date(ts).setHours(0,0,0,0))/864e5);
 if(days<=0)return d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
 if(days===1)return 'Hier';
 if(days<7)return d.toLocaleDateString('fr-FR',{weekday:'long'});
 return d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
}
function openConvMenu(){
 const m=$('#aiConvMenu');
 if(!m.hidden){m.hidden=true;return}
 $('#aiModelMenu').hidden=true;
 const pr=PR(),list=[...pr.chats].sort((a,b)=>(b.updated||0)-(a.updated||0));
 m.innerHTML=`<button class="cm-new" data-c="new">${ic('plus',15)}Nouvelle conversation</button>`+list.map(c=>`<div class="cm-row${c.id===pr.curChat?' cur':''}" data-c="${c.id}"><span class="t" title="${esc(c.name)}">${esc(c.name)}</span><small>${c.messages.length?fmtDate(c.updated||c.created):'vide'}</small><span class="acts"><button class="ib sm" data-ca="ren" title="Renommer">${ic('edit',14)}</button><button class="ib sm" data-ca="dup" title="Dupliquer">${ic('copy',14)}</button><button class="ib sm" data-ca="del" title="Supprimer" style="color:var(--danger)">${ic('trash',14)}</button></span></div>`).join('');
 m.hidden=false;
}
$('#aiConv').onclick=e=>{e.stopPropagation();openConvMenu()};
$('#aiNew').onclick=()=>{newChat();$('#aiInput').focus()};
$('#aiConvMenu').addEventListener('click',e=>{
 e.stopPropagation();
 const row=e.target.closest('[data-c]');if(!row)return;
 const id=row.dataset.c,b=e.target.closest('[data-ca]');
 if(id==='new'){newChat();$('#aiConvMenu').hidden=true;return}
 if(!b){switchChat(id);$('#aiConvMenu').hidden=true;return}
 const a=b.dataset.ca;
 if(a==='ren')renameChat(id);else if(a==='dup')duplicateChat(id);else if(a==='del')deleteChat(id);
 if(!$('#aiConvMenu').hidden){$('#aiConvMenu').hidden=true;openConvMenu()}
});

/* ---------- Choix du modèle (réservé à l'administrateur : la configuration est sur le serveur) ---------- */
async function adminSaveLlm(patch){
 try{LLM=await api('PUT','/llm/config',patch);return true}
 catch(e){toast(e.message);return false}
}
$('#aiModelBtn').onclick=e=>{
 e.stopPropagation();const m=$('#aiModelMenu');
 if(!m.hidden){m.hidden=true;return}
 if(!LLM.canEdit){toast(llmReady()?'Modèle choisi par l\'administrateur : '+llmLabel():'Aucun modèle configuré : contactez un administrateur');return}
 $('#aiConvMenu').hidden=true;
 const ids=Object.keys(LLM.providers||{}).filter(id=>LLM.providers[id].hasKey||(id==='custom'&&LLM.providers[id].base));
 const act=(LLM.providers||{})[LLM.active]||{};
 m.innerHTML=(ids.length?ids.map(id=>`<button class="mm-item${id===LLM.active?' cur':''}" data-pv="${id}"><span class="pv-dot ok"></span><span><b>${esc(LLM.catalog[id].label.split(' (')[0])}</b><small>${esc(LLM.providers[id].effective)}</small></span></button>`).join(''):'<div class="mm-empty">Aucun fournisseur configuré.</div>')
  +((act.list||[]).length?'<div class="mm-empty">Modèles de '+esc(LLM.catalog[LLM.active].label.split(' (')[0])+'</div>'+act.list.slice(0,15).map(x=>`<button class="mm-item${x===act.effective?' cur':''}" data-md="${esc(x)}"><span><b>${esc(x)}</b></span></button>`).join(''):'')
  +`<button class="mm-item" data-pv="__set">${ic('gear',15)}<span><b>Réglages de l'IA…</b></span></button>`;
 m.hidden=false;
};
$('#aiModelMenu').addEventListener('click',async e=>{
 e.stopPropagation();
 const md=e.target.closest('[data-md]');
 if(md){$('#aiModelMenu').hidden=true;if(await adminSaveLlm({providers:{[LLM.active]:{model:md.dataset.md,auto:false}}})){renderChat();toast('Modèle : '+llmLabel())}return}
 const b=e.target.closest('[data-pv]');if(!b)return;
 $('#aiModelMenu').hidden=true;
 if(b.dataset.pv==='__set')return openLlmSettings();
 if(await adminSaveLlm({active:b.dataset.pv})){renderChat();toast('Modèle : '+llmLabel())}
});
$('#aiSet').onclick=()=>LLM.canEdit?openLlmSettings():toast('Les réglages de l\'IA sont gérés par un administrateur');
document.addEventListener('click',e=>{
 if(!e.target.closest('#aiConvMenu,#aiConv'))$('#aiConvMenu').hidden=true;
 if(!e.target.closest('#aiModelMenu,#aiModelBtn'))$('#aiModelMenu').hidden=true;
});

/* ---------- Réglages du fournisseur (administrateur) ---------- */
const llmDlg=$('#llmDlg');let llmSel='openai';
function openLlmSettings(){
 if(!LLM.canEdit)return toast('Réservé aux administrateurs');
 llmSel=LLM.active;renderLlmDlg();if(!llmDlg.open)llmDlg.showModal();
 api('GET','/llm/config').then(c=>{LLM=c;if(llmDlg.open)renderLlmDlg();renderChat()}).catch(()=>{});
}
function renderLlmDlg(){
 const cat=LLM.catalog,P0=cat[llmSel],raw=LLM.providers[llmSel];
 $('#llmList').innerHTML=Object.keys(cat).map(id=>{
  const r=LLM.providers[id],ok=(r.hasKey||(id==='custom'&&r.base))&&r.effective;
  return `<button class="prov${id===llmSel?' sel':''}" data-pv="${id}"><span class="pv-dot ${ok?'ok':''}"></span><span class="pv-name">${esc(cat[id].label)}</span>${LLM.active===id?'<span class="pill">actif</span>':''}</button>`;
 }).join('');
 $('#llmForm').innerHTML=`
  <h3>${esc(P0.label)}</h3>
  <p class="hint">${llmSel==='custom'?'Tout service compatible avec l\'API OpenAI (Ollama, LM Studio, OpenRouter, proxy maison…).':'Clé à créer sur '+esc(P0.hint)+'.'} Elle est chiffrée sur le serveur et n'est jamais renvoyée aux navigateurs.</p>
  <div class="field"><label>Clé d'API ${raw.hasKey?`<span class="pill">enregistrée ${esc(raw.keyTail)}</span>`:''}</label><div class="row"><input class="in" id="lKey" type="password" autocomplete="new-password" spellcheck="false" placeholder="${raw.hasKey?'Laisser vide pour conserver la clé actuelle':(llmSel==='custom'?'(facultative)':'Collez la clé puis validez')}">${raw.hasKey?`<button class="btn sm danger" id="lClear">Supprimer</button>`:''}</div></div>
  <div class="field"><label>Modèle</label>${llmSel==='custom'?'':`<label class="chk"><input type="checkbox" id="lAuto" ${raw.auto?'checked':''}> Choisir automatiquement le plus récent (repli si un modèle est retiré)</label>`}${raw.list.length?`<select class="in" id="lPick" style="margin-top:6px"><option value="">— choisir dans la liste (${raw.list.length} modèles, du plus récent au plus ancien) —</option>${raw.list.map(m=>`<option value="${esc(m)}"${m===raw.effective?' selected':''}>${esc(m)}${raw.bad.includes(m)?' (indisponible)':''}</option>`).join('')}</select>`:''}<div class="row" style="margin-top:6px"><input class="in" id="lModel" list="lModels" autocomplete="off" spellcheck="false" value="${esc(raw.effective)}" placeholder="Nom du modèle (saisie libre)"><datalist id="lModels">${(raw.list.length?raw.list:P0.models).map(m=>`<option value="${esc(m)}">`).join('')}</datalist><button class="btn sm" id="lRefresh" title="Interroger le fournisseur">${ic('refresh',15)}Actualiser</button></div><div class="hint" id="lHint">${raw.auto?'Mode automatique : choisissez un modèle dans la liste ou saisissez-le pour le fixer.':'Modèle fixé manuellement.'}</div></div>
  <div class="field"><label>URL de base ${llmSel==='custom'?'(obligatoire)':'(facultative, pour un proxy)'}</label><input class="in" id="lBase" spellcheck="false" value="${esc(raw.base)}" placeholder="${esc(P0.base||'https://mon-serveur/v1')}"></div>
  <div class="row" style="margin-top:4px"><button class="btn" id="lTest">${ic('bolt',15)}Tester le fournisseur actif</button><button class="btn primary" id="lUse">${LLM.active===llmSel?'Fournisseur actif ✓':'Utiliser ce fournisseur'}</button></div>
  <div class="status" id="lStatus"></div>`;
 $('#llmSteps').value=LLM.maxSteps;$('#llmDel').checked=LLM.allowDelete!==false;
}
async function llmPatch(patch,redraw=true){
 if(await adminSaveLlm(patch)){if(redraw)renderLlmDlg();renderChat();return true}
 return false;
}
$('#llmList').addEventListener('click',e=>{const b=e.target.closest('[data-pv]');if(!b)return;llmSel=b.dataset.pv;renderLlmDlg()});
$('#llmForm').addEventListener('change',async e=>{
 const id=e.target.id,pv=llmSel;
 if(id==='lKey'){const k=e.target.value.trim();if(!k)return;e.target.value='';if(await llmPatch({providers:{[pv]:{key:k}}})){$('#lHint').textContent='Clé enregistrée. Recherche des modèles…';try{LLM=await api('POST','/llm/models',{provider:pv});renderLlmDlg();renderChat()}catch(err){$('#lHint').textContent='Clé enregistrée, mais la liste est indisponible : '+err.message}}}
 else if(id==='lAuto')llmPatch({providers:{[pv]:{auto:e.target.checked,resetBad:e.target.checked}}});
 else if(id==='lPick'&&e.target.value)llmPatch({providers:{[pv]:{model:e.target.value,auto:false}}});
 else if(id==='lModel')llmPatch({providers:{[pv]:{model:e.target.value,auto:false}}});
 else if(id==='lBase')llmPatch({providers:{[pv]:{base:e.target.value}}},false);
});
$('#llmForm').addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 const st=$('#lStatus');
 if(b.id==='lUse')llmPatch({active:llmSel});
 else if(b.id==='lClear'){if(await uiConfirm('La clé enregistrée pour ce fournisseur sera effacée du serveur.',{title:'Supprimer la clé ?',ok:'Supprimer',danger:true}))llmPatch({providers:{[llmSel]:{clearKey:true}}})}
 else if(b.id==='lRefresh'){
  $('#lHint').textContent='Recherche des modèles…';
  try{await adminSaveLlm({providers:{[llmSel]:{resetBad:true}}});LLM=await api('POST','/llm/models',{provider:llmSel});renderLlmDlg();renderChat();$('#lHint').textContent=`${LLM.providers[llmSel].list.length} modèle(s) disponibles (le plus récent d'abord).`}
  catch(err){$('#lHint').textContent='Liste indisponible : '+(err.message||err)+' — saisissez le nom à la main.'}
 }else if(b.id==='lTest'){
  st.className='status';st.textContent='Test en cours…';
  try{const r=await api('POST','/llm/test',{});st.className='status ok';st.textContent='Connexion réussie ('+r.model+'). Réponse : « '+r.text+' »'}
  catch(err){st.className='status ko';st.textContent=err.message||String(err)}
 }
});
$('#llmSteps').addEventListener('change',e=>llmPatch({maxSteps:Math.max(3,Math.min(40,+e.target.value||14))},false));
$('#llmDel').addEventListener('change',e=>llmPatch({allowDelete:e.target.checked},false));
$('#llmClose').onclick=()=>{llmDlg.close();renderChat()};
