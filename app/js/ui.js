/* Boîtes de dialogue de l'application (remplacent alert / confirm / prompt du navigateur) */
(function(){
 const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function build(o,withInput){
  const d=document.createElement('dialog');d.className='uidlg'+(o.danger?' danger':'');
  const icon=o.danger?'trash':(withInput?'edit':'check');
  d.innerHTML=`<form method="dialog"><div class="ud-ic">${typeof ic==='function'?ic(icon):''}</div>
   <div class="ud-body"><h3>${esc(o.title)}</h3>${o.message?`<p>${esc(o.message)}</p>`:''}
   ${withInput?`<input class="in ud-in" type="text" autocomplete="off" spellcheck="false" value="${esc(o.value||'')}" placeholder="${esc(o.placeholder||'')}"><div class="ud-err" hidden></div>`:''}</div>
   <div class="ud-ft"><button type="button" class="btn ud-no">${esc(o.cancel||'Annuler')}</button><button type="submit" class="btn primary ud-ok">${esc(o.ok||'Valider')}</button></div></form>`;
  return d;
 }
 function show(o,withInput){
  return new Promise(res=>{
   const d=build(o,withInput);document.body.appendChild(d);
   const inp=d.querySelector('.ud-in');let out=withInput?null:false;
   const done=()=>{d.close()};
   d.querySelector('.ud-no').onclick=done;
   d.addEventListener('cancel',()=>{out=withInput?null:false});
   d.querySelector('form').addEventListener('submit',e=>{
    e.preventDefault();
    if(withInput){const v=inp.value.trim();if(!v&&!o.allowEmpty){const er=d.querySelector('.ud-err');er.textContent='Ce champ est obligatoire.';er.hidden=false;inp.focus();return}out=v}else out=true;
    done();
   });
   d.addEventListener('click',e=>{if(e.target===d)done()});
   d.addEventListener('close',()=>{d.remove();res(out)});
   d.showModal();
   if(inp){inp.focus();inp.select()}else d.querySelector('.ud-ok').focus();
  });
 }
 /* uiConfirm('Message', {title, ok, cancel, danger}) -> Promise<boolean> */
 window.uiConfirm=(message,o={})=>show({title:o.title||'Confirmer',message,ok:o.ok||'Confirmer',cancel:o.cancel,danger:o.danger},false);
 /* uiPrompt('Titre', {value, message, ok, placeholder}) -> Promise<string|null> */
 window.uiPrompt=(title,o={})=>show({title,message:o.message,value:o.value,ok:o.ok||'Enregistrer',cancel:o.cancel,placeholder:o.placeholder},true);
})();
