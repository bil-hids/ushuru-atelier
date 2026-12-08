// Test de bout en bout de l'API (serveur lancé sur BASE, base vide). Usage : node test/api.test.js
const BASE=process.env.BASE||'http://localhost:3000';
let fails=0;const ok=(c,m)=>{console.log((c?'  ok  ':'ECHEC ')+m);if(!c)fails++};
function client(){
 let sid='';
 return async(method,url,body,hdr={})=>{
  const r=await fetch(BASE+url,{method,headers:{'Content-Type':'application/json','X-Requested-With':'atelier',...(sid?{Cookie:'sid='+sid}:{}),...hdr},body:body===undefined?undefined:JSON.stringify(body)});
  const sc=r.headers.get('set-cookie');if(sc){const m=sc.match(/sid=([^;]*)/);if(m)sid=m[1]}
  let j=null;try{j=await r.json()}catch(e){}
  return{s:r.status,j};
 };
}
const proc=(id,n)=>({id,name:'P'+id,nodes:Array.from({length:n},(_,i)=>({id:'n'+i,label:'N'+i,type:'etape',parent:null,x:0,y:0})),edges:[]});
(async()=>{
 const A=client(),B=client(),C=client(),D=client(),anon=client();
 let r=await anon('GET','/api/workspace');ok(r.s===401,'workspace refusé sans connexion');
 r=await anon('POST','/api/auth/login',{email:'a@b.cd',password:'x'},{'X-Requested-With':''});ok(r.s===403,'CSRF : en-tête manquant refusé');
 r=await A('POST','/api/auth/setup',{email:'admin@test.cd',name:'Admin',password:'court'});ok(r.s===400,'mot de passe court refusé');
 r=await A('POST','/api/auth/setup',{email:'admin@test.cd',name:'Admin',password:'motdepasse-solide-1'});ok(r.s===200&&r.j.user.role==='admin','création de l\'administrateur');
 r=await B('POST','/api/auth/setup',{email:'x@test.cd',name:'X',password:'motdepasse-solide-1'});ok(r.s===409,'setup refusé une fois installé');
 r=await A('POST','/api/users',{email:'ed@test.cd',name:'Éditeur',password:'motdepasse-solide-2',role:'user'});ok(r.s===200,'admin crée un utilisateur');
 r=await A('POST','/api/users',{email:'lect@test.cd',name:'Lecteur',password:'motdepasse-solide-3',role:'user'});ok(r.s===200,'admin crée un 2e utilisateur');
 r=await B('POST','/api/auth/login',{email:'ed@test.cd',password:'faux'});ok(r.s===401,'mauvais mot de passe refusé');
 r=await B('POST','/api/auth/login',{email:'ed@test.cd',password:'motdepasse-solide-2'});ok(r.s===200,'connexion éditeur');
 r=await C('POST','/api/auth/login',{email:'lect@test.cd',password:'motdepasse-solide-3'});ok(r.s===200,'connexion lecteur');
 r=await B('GET','/api/users');ok(r.s===403,'un utilisateur simple ne liste pas les comptes');
 r=await B('PUT','/api/llm/config',{active:'google'});ok(r.s===403,'un utilisateur simple ne change pas l\'IA');
 // projets
 const pid='11111111-1111-4111-8111-111111111111';
 r=await B('POST','/api/projects',{id:pid,name:'DGI',procs:[proc('a',3)],cur:'a',chats:[{id:'c1',name:'Test',messages:[{role:'user',content:'salut'}]}]});ok(r.s===200&&r.j.id===pid,'éditeur crée un projet');
 r=await C('GET','/api/workspace');ok(r.s===200&&r.j.projects.length===0,'le lecteur ne voit pas le projet d\'un autre');
 r=await C('PUT','/api/projects/'+pid,{baseVersion:1,name:'DGI',procs:[proc('a',1)]});ok(r.s===404,'accès à un projet non partagé : introuvable');
 r=await B('PUT','/api/projects/'+pid+'/members',{email:'lect@test.cd',role:'viewer'});ok(r.s===200,'le propriétaire partage en lecture');
 r=await C('GET','/api/workspace');ok(r.j.projects.length===1&&r.j.projects[0].role==='viewer'&&r.j.projects[0].procs[0].nodes.length===3,'le lecteur voit le projet');
 ok(r.j.projects[0].chats.length===0,'les conversations restent privées');
 r=await C('PUT','/api/projects/'+pid,{baseVersion:1,name:'DGI',procs:[proc('a',1)]});ok(r.s===403,'le lecteur ne peut pas modifier');
 r=await C('PUT','/api/projects/'+pid+'/members',{email:'lect@test.cd',role:'owner'});ok(r.s===403,'le lecteur ne s\'auto-promeut pas');
 r=await C('POST','/api/llm/chat',{projectId:pid,system:'x',messages:[{role:'user',text:'a'}]});ok(r.s===403,'le lecteur ne peut pas utiliser l\'IA d\'édition');
 r=await B('PUT','/api/projects/'+pid,{baseVersion:1,name:'DGI',procs:[proc('a',5),proc('b',2)],cur:'b'});ok(r.s===200&&r.j.version===2,'l\'éditeur enregistre (version 2)');
 r=await B('PUT','/api/projects/'+pid,{baseVersion:1,name:'DGI',procs:[proc('a',9)]});ok(r.s===409&&r.j.version===2,'conflit de version détecté');
 r=await B('PUT','/api/projects/'+pid,{baseVersion:2,name:'DGI',procs:[proc('a',5),proc('b',2)],cur:'b'});ok(r.s===200&&r.j.version===2,'sans changement : version inchangée');
 r=await B('GET','/api/projects/'+pid+'/history/a');ok(r.j.versions.length===2,'historique des versions');
 r=await B('PUT','/api/projects/'+pid+'/chats',{chats:[{id:'c1',name:'Renommée',messages:[]},{id:'c2',name:'Autre',messages:[]}]});ok(r.s===200,'sauvegarde des conversations');
 r=await B('GET','/api/workspace');ok(r.j.projects[0].chats.length===2&&r.j.projects[0].procs.length===2&&r.j.projects[0].cur==='b','relecture complète du projet');
 r=await B('DELETE','/api/projects/'+pid+'/members/'+r.j.user.id);ok(r.s===409,'on ne retire pas le dernier propriétaire');
 r=await C('DELETE','/api/projects/'+pid);ok(r.s===404||r.s===403,'le lecteur ne supprime pas');
 r=await A('GET','/api/workspace');ok(r.j.projects.length===0,"l'admin ne voit pas les projets des autres comptes");
 r=await A('GET','/api/projects/'+pid+'/members');ok(r.s===404,"l'admin n'accède pas non plus au projet d'un autre");
 r=await D('POST','/api/auth/register',{email:'nouveau@test.cd',name:'Nouveau',password:'court'});ok(r.s===400,'inscription : mot de passe court refusé');
 r=await D('POST','/api/auth/register',{email:'nouveau@test.cd',name:'Nouveau',password:'motdepasse-solide-9'});ok(r.s===200&&r.j.user.role==='user','inscription : compte créé (utilisateur simple)');
 r=await D('POST','/api/auth/register',{email:'NOUVEAU@test.cd',name:'Doublon',password:'motdepasse-solide-9'});ok(r.s===409,'inscription : doublon refusé');
 r=await D('GET','/api/workspace');ok(r.s===200&&r.j.projects.length===0,'le nouveau compte démarre sans données');
 r=await D('POST','/api/projects',{name:'Perso',procs:[proc('z',1)],cur:'z'});ok(r.s===200,'le nouveau compte crée son projet');
 r=await B('GET','/api/workspace');ok(r.j.projects.every(p=>p.name!=='Perso'),'les autres comptes ne voient pas ce projet');
 r=await A('PUT','/api/llm/config',{active:'google',providers:{google:{key:'cle-secrete-123456',auto:true}}});ok(r.s===200&&r.j.providers.google.hasKey&&!JSON.stringify(r.j).includes('cle-secrete-123456'),'clé enregistrée sans jamais être renvoyée');
 r=await B('GET','/api/llm/config');ok(r.s===200&&!r.j.providers&&r.j.active==='google'&&!JSON.stringify(r.j).includes('cle-secrete'),'vue non-admin sans secrets');
 r=await A('PATCH','/api/users/'+(await A('GET','/api/auth/me')).j.user.id,{role:'user'});ok(r.s===409,'on ne retire pas le dernier admin');
 r=await A('PATCH','/api/users/'+(await A('GET','/api/users')).j.users.find(u=>u.email==='ed@test.cd').id,{active:false});ok(r.s===200,'désactivation d\'un compte');
 r=await B('GET','/api/workspace');ok(r.s===401,'session coupée après désactivation');
 r=await A('GET','/api/audit');ok(r.j.events.length>5,'journal d\'audit renseigné');
 r=await B('DELETE','/api/projects/'+pid);
 console.log(fails?`\n${fails} échec(s)`:'\nTout est bon');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
