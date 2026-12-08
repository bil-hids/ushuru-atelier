/* Vue HTML : tableau de bord interactif généré à partir des schémas du projet courant (vue-html/viewer.html) */
(function(){
 const ov=document.createElement('div');ov.id='htmlView';ov.hidden=true;
 ov.innerHTML='<div class="hvbar"><b>Tableau de bord des procédures</b><button class="btn" id="hvClose">Fermer</button></div><iframe title="Tableau de bord des procédures" src="vue-html/viewer.html"></iframe>';
 document.body.appendChild(ov);
 const fr=ov.querySelector('iframe');let ready=false;
 function send(){
  if(!ready||!fr.contentWindow)return;
  const pr=PR();
  fr.contentWindow.postMessage({type:'ushuru-data',data:{user:(AUTH.user&&(AUTH.user.name||AUTH.user.email))||'',name:pr.name,desc:pr.desc||'',cur:pr.cur,procs:pr.procs.map(p=>({id:p.id,name:p.name,nodes:p.nodes,edges:p.edges}))}},location.origin);
 }
 addEventListener('message',e=>{if(e.origin===location.origin&&e.data&&e.data.type==='ushuru-ready'){ready=true;if(!ov.hidden)send()}});
 function open(){ov.hidden=false;send()}
 function close(){ov.hidden=true}
 document.getElementById('bHtml').addEventListener('click',open);
 ov.querySelector('#hvClose').addEventListener('click',close);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden)close()});
})();
