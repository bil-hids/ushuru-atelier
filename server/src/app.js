const express=require('express'),crypto=require('crypto');
const {Op,UniqueConstraintError}=require('sequelize');
const cfg=require('./config'),{sequelize,tx}=require('./db'),sec=require('./security'),llm=require('./llmService');
const M=require('./models');
const {User,Session,Project,ProjectMember,Procedure,ProcedureHistory,Chat,AuditLog}=M;

class HttpError extends Error{constructor(status,msg,extra){super(msg);this.status=status;this.extra=extra}}
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const app=express();
if(cfg.trustProxy)app.set('trust proxy',1);
app.disable('x-powered-by');
app.use((req,res,next)=>{
 res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Referrer-Policy':'same-origin','Cache-Control':req.path.startsWith('/api/')?'no-store':'no-cache'});
 next();
});
app.use(express.json({limit:'25mb'}));

/* ---------- Cookies, session, protection CSRF ---------- */
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split(/=(.*)/s).slice(0,2)).filter(x=>x[0]).map(([k,v])=>[k,decodeURIComponent(v||'')]));
function setSession(res,token,days){
 res.append('Set-Cookie',`sid=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.round(days*86400)}${cfg.cookieSecure?'; Secure':''}`);
}
app.use('/api',(req,res,next)=>{
 if(!['GET','HEAD','OPTIONS'].includes(req.method)){
  const o=req.headers.origin;
  if(o&&new URL(o).host!==req.headers.host)return next(new HttpError(403,'Origine refusée.'));
  if(req.headers['x-requested-with']!=='atelier')return next(new HttpError(403,'En-tête de sécurité manquant.'));
 }
 next();
});
const inDays=d=>new Date(Date.now()+d*86400000);
async function loadUser(req){
 const t=cookies(req).sid;if(!t)return null;
 const s=await Session.findOne({where:{tokenHash:sec.sha256(t),expiresAt:{[Op.gt]:new Date()}},include:{model:User,where:{active:true},required:true}});
 if(!s)return null;
 if(s.expiresAt-Date.now()<cfg.sessionDays*43200000)s.update({expiresAt:inDays(cfg.sessionDays)}).catch(()=>{}); // moins de la moitié restante : on prolonge
 const u=s.User;return{id:u.id,email:u.email,name:u.name,role:u.role};
}
const auth=wrap(async(req,res,next)=>{const u=await loadUser(req);if(!u)throw new HttpError(401,'Connexion requise.');req.user=u;next()});
const adminOnly=(req,res,next)=>req.user.role==='admin'?next():next(new HttpError(403,'Réservé aux administrateurs.'));
const audit=(req,action,projectId,detail)=>AuditLog.create({userId:req.user&&req.user.id||null,userEmail:req.user&&req.user.email||null,projectId:projectId||null,action,detail:detail||{}}).catch(e=>console.error('[audit]',e.message));

/* limitation simple des essais de connexion et des appels IA */
const hits=new Map();
function limit(key,max,windowMs){
 const now=Date.now(),a=(hits.get(key)||[]).filter(t=>now-t<windowMs);
 if(a.length>=max){hits.set(key,a);return false}
 a.push(now);hits.set(key,a);return true;
}
setInterval(()=>{const now=Date.now();for(const[k,a]of hits){if(!a.length||now-a[a.length-1]>900000)hits.delete(k)}},300000).unref();

/* ---------- Authentification ---------- */
const userView=u=>({id:u.id,email:u.email,name:u.name,role:u.role});
async function startSession(res,userId){
 const t=sec.newToken();
 await Session.create({tokenHash:sec.sha256(t),userId,expiresAt:inDays(cfg.sessionDays)});
 setSession(res,t,cfg.sessionDays);
}
app.get('/api/auth/me',wrap(async(req,res)=>{
 const u=await loadUser(req);
 res.json({user:u?userView(u):null,needsSetup:(await User.count())===0,signup:cfg.allowSignup});
}));
app.post('/api/auth/setup',wrap(async(req,res)=>{
 const {email,name,password}=req.body||{};
 if(!sec.isEmail(email))throw new HttpError(400,'Adresse e-mail invalide.');
 const pe=sec.checkPassword(password);if(pe)throw new HttpError(400,pe);
 const passHash=await sec.hashPassword(password);
 const u=await tx(async t=>{
  await sequelize.query('lock table users in share row exclusive mode',{transaction:t});
  if(await User.count({transaction:t}))throw new HttpError(409,'L\'installation est déjà faite.');
  return User.create({email:email.toLowerCase().trim(),name:String(name||'Administrateur').trim().slice(0,100),passHash,role:'admin',lastLogin:new Date()},{transaction:t});
 });
 await startSession(res,u.id);req.user=u;audit(req,'setup',null,{});
 res.json({user:userView(u)});
}));
app.post('/api/auth/register',wrap(async(req,res)=>{
 if(!cfg.allowSignup)throw new HttpError(403,'La création de compte est désactivée.');
 if(!limit('reg|'+req.ip,10,60*60000))throw new HttpError(429,'Trop de créations de compte depuis cette adresse. Réessayez plus tard.');
 const {email,name,password}=req.body||{};
 if(!sec.isEmail(email))throw new HttpError(400,'Adresse e-mail invalide.');
 const nm=String(name||'').trim().slice(0,100);if(!nm)throw new HttpError(400,'Le nom est obligatoire.');
 const pe=sec.checkPassword(password);if(pe)throw new HttpError(400,pe);
 if((await User.count())===0)throw new HttpError(409,"Terminez d'abord la première installation.");
 const mail=email.toLowerCase().trim();
 if(await User.findOne({where:{email:mail}}))throw new HttpError(409,'Un compte existe déjà avec cette adresse. Connectez-vous.');
 let u;
 try{u=await User.create({email:mail,name:nm,passHash:await sec.hashPassword(password),role:'user',lastLogin:new Date()})}
 catch(e){if(e instanceof UniqueConstraintError)throw new HttpError(409,'Un compte existe déjà avec cette adresse. Connectez-vous.');throw e}
 await startSession(res,u.id);req.user=u;audit(req,'register',null,{});
 res.json({user:userView(u)});
}));
app.post('/api/auth/login',wrap(async(req,res)=>{
 const {email,password}=req.body||{};
 const k='login|'+req.ip+'|'+String(email||'').toLowerCase();
 if(!limit(k,8,15*60000))throw new HttpError(429,'Trop d\'essais. Réessayez dans quelques minutes.');
 const u=await User.findOne({where:{email:String(email||'').toLowerCase().trim()}});
 const ok=u?await sec.verifyPassword(String(password||''),u.passHash):(await sec.verifyPassword('x','00$00'),false);
 if(!ok||!u.active)throw new HttpError(401,'Identifiants incorrects.');
 await startSession(res,u.id);
 await u.update({lastLogin:new Date()});
 req.user=u;audit(req,'login',null,{});
 res.json({user:userView(u)});
}));
/* ---------- Présence : personnes connectées en ce moment (mémoire du serveur, fenêtre de 45 s) ---------- */
const online=new Map();
const ONLINE_MS=45000;
const onlineNow=()=>{const now=Date.now();for(const[k,v]of online)if(now-v.t>ONLINE_MS)online.delete(k);return[...online.values()]};
app.get('/api/presence',auth,wrap(async(req,res)=>{
 online.set(req.user.id,{t:Date.now(),name:req.user.name,email:req.user.email,role:req.user.role});
 const list=onlineNow();
 res.json({online:list.length,users:req.user.role==='admin'?list.map(x=>({name:x.name,email:x.email,role:x.role})).sort((a,b)=>a.name.localeCompare(b.name)):undefined});
}));
app.post('/api/auth/logout',wrap(async(req,res)=>{
 try{const u=await loadUser(req);if(u)online.delete(u.id)}catch(e){}
 const t=cookies(req).sid;if(t)await Session.destroy({where:{tokenHash:sec.sha256(t)}});
 res.append('Set-Cookie','sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');res.json({ok:true});
}));
app.post('/api/auth/password',auth,wrap(async(req,res)=>{
 const {oldPassword,newPassword}=req.body||{};
 const pe=sec.checkPassword(newPassword);if(pe)throw new HttpError(400,pe);
 const u=await User.findByPk(req.user.id);
 if(!(await sec.verifyPassword(String(oldPassword||''),u.passHash)))throw new HttpError(403,'Ancien mot de passe incorrect.');
 await u.update({passHash:await sec.hashPassword(newPassword)});
 const t=cookies(req).sid;await Session.destroy({where:{userId:u.id,tokenHash:{[Op.ne]:sec.sha256(t||'')}}});
 audit(req,'password.change',null,{});res.json({ok:true});
}));

/* ---------- Utilisateurs (administrateur) ---------- */
app.get('/api/users',auth,adminOnly,wrap(async(req,res)=>{
 const us=await User.findAll({order:[['createdAt','ASC']]});
 res.json({users:us.map(u=>({id:u.id,email:u.email,name:u.name,role:u.role,active:u.active,created_at:u.createdAt,last_login:u.lastLogin}))});
}));
app.post('/api/users',auth,adminOnly,wrap(async(req,res)=>{
 const {email,name,password,role}=req.body||{};
 if(!sec.isEmail(email))throw new HttpError(400,'Adresse e-mail invalide.');
 const pe=sec.checkPassword(password);if(pe)throw new HttpError(400,pe);
 if(!String(name||'').trim())throw new HttpError(400,'Le nom est obligatoire.');
 try{
  const u=await User.create({email:email.toLowerCase().trim(),name:String(name).trim().slice(0,100),passHash:await sec.hashPassword(password),role:role==='admin'?'admin':'user'});
  audit(req,'user.create',null,{email:u.email,role:u.role});res.json({user:{id:u.id,email:u.email,name:u.name,role:u.role,active:u.active}});
 }catch(e){if(e instanceof UniqueConstraintError)throw new HttpError(409,'Cette adresse e-mail est déjà utilisée.');throw e}
}));
app.patch('/api/users/:id',auth,adminOnly,wrap(async(req,res)=>{
 if(!sec.isUuid(req.params.id))throw new HttpError(400,'Identifiant invalide.');
 const b=req.body||{};
 await tx(async t=>{
  const cur=await User.findByPk(req.params.id,{transaction:t,lock:t.LOCK.UPDATE});
  if(!cur)throw new HttpError(404,'Utilisateur introuvable.');
  const role=b.role?(b.role==='admin'?'admin':'user'):cur.role,active=b.active===undefined?cur.active:!!b.active;
  if(cur.role==='admin'&&cur.active&&(role!=='admin'||!active)){
   const n=await User.count({where:{role:'admin',active:true,id:{[Op.ne]:cur.id}},transaction:t});
   if(!n)throw new HttpError(409,'Il doit rester au moins un administrateur actif.');
  }
  let passHash=cur.passHash;
  if(b.password!==undefined){const pe=sec.checkPassword(b.password);if(pe)throw new HttpError(400,pe);passHash=await sec.hashPassword(b.password)}
  await cur.update({name:String(b.name||cur.name).trim().slice(0,100),role,active,passHash},{transaction:t});
  if(!active||b.password!==undefined)await Session.destroy({where:{userId:cur.id},transaction:t});
 });
 audit(req,'user.update',null,{id:req.params.id,fields:Object.keys(b).filter(k=>k!=='password')});
 res.json({ok:true});
}));

/* ---------- Projets et droits ---------- */
const RANK={viewer:1,editor:2,owner:3};
async function roleOn(user,projectId,t){
 if(!sec.isUuid(projectId))return null;
 const m=await ProjectMember.findOne({where:{projectId,userId:user.id},transaction:t});
 return m?m.role:null;
}
const need=min=>wrap(async(req,res,next)=>{
 const r=await roleOn(req.user,req.params.id);
 if(!r)throw new HttpError(404,'Projet introuvable.');
 if(RANK[r]<RANK[min])throw new HttpError(403,min==='owner'?'Réservé au propriétaire du projet.':'Vous n\'avez pas le droit de modifier ce projet.');
 req.role=r;next();
});
const hashProc=p=>crypto.createHash('sha256').update(JSON.stringify({n:p.nodes,e:p.edges})).digest('hex');
function cleanProcs(list){
 if(!Array.isArray(list)||!list.length)throw new HttpError(400,'Un projet doit contenir au moins une procédure.');
 const seen=new Set();
 return list.map(p=>{
  const id=String(p&&p.id||'').slice(0,80);
  if(!id||seen.has(id))throw new HttpError(400,'Identifiant de procédure invalide ou en double.');seen.add(id);
  return{id,name:String(p.name||'Procédure').slice(0,200),nodes:Array.isArray(p.nodes)?p.nodes:[],edges:Array.isArray(p.edges)?p.edges:[]};
 });
}
function cleanChats(list){
 if(!Array.isArray(list))return[];
 return list.slice(0,200).map(c=>({id:String(c.id||'').slice(0,80),name:String(c.name||'Conversation').slice(0,200),created:+c.created||Date.now(),updated:+c.updated||Date.now(),messages:Array.isArray(c.messages)?c.messages:[]})).filter(c=>c.id);
}
async function saveProcs(t,projectId,procs,userId){
 const old=new Map((await Procedure.findAll({where:{projectId},attributes:['id','name','dataHash'],transaction:t})).map(r=>[r.id,r]));
 let changed=false;
 for(let i=0;i<procs.length;i++){
  const p=procs[i],h=hashProc(p),o=old.get(p.id),data={nodes:p.nodes,edges:p.edges};
  if(!o||o.dataHash!==h||o.name!==p.name){
   changed=true;
   await Procedure.upsert({projectId,id:p.id,name:p.name,position:i,data,dataHash:h,updatedBy:userId},{transaction:t});
   if(!o||o.dataHash!==h){
    await ProcedureHistory.create({projectId,procId:p.id,name:p.name,data,savedBy:userId},{transaction:t});
    const keep=await ProcedureHistory.findAll({where:{projectId,procId:p.id},order:[['id','DESC']],limit:cfg.historyKeep,attributes:['id'],transaction:t});
    await ProcedureHistory.destroy({where:{projectId,procId:p.id,id:{[Op.notIn]:keep.map(k=>k.id)}},transaction:t});
   }
  }else if(o.position!==i)await Procedure.update({position:i},{where:{projectId,id:p.id},transaction:t});
  old.delete(p.id);
 }
 if(old.size){changed=true;await Procedure.destroy({where:{projectId,id:{[Op.in]:[...old.keys()]}},transaction:t})}
 return changed;
}
async function saveChats(t,projectId,userId,chats){
 for(let i=0;i<chats.length;i++){
  const c=chats[i];
  await Chat.upsert({projectId,userId,id:c.id,name:c.name,position:i,messages:c.messages,createdMs:c.created,updatedMs:c.updated},{transaction:t});
 }
 await Chat.destroy({where:{projectId,userId,...(chats.length?{id:{[Op.notIn]:chats.map(c=>c.id)}}:{})},transaction:t});
}
const projView=(p,role,procs,chats)=>({id:p.id,name:p.name,desc:p.descr,created:new Date(p.createdAt).getTime(),version:p.version,role,cur:p.curProc,
 procs:procs.map(x=>({id:x.id,name:x.name,nodes:x.data.nodes||[],edges:x.data.edges||[]})),
 chats:chats.map(c=>({id:c.id,name:c.name,created:+c.createdMs,updated:+c.updatedMs,messages:c.messages}))});

app.get('/api/workspace',auth,wrap(async(req,res)=>{
 /* Chaque compte ne voit que ses propres projets et ceux qu'on a partagés avec lui (y compris l'administrateur). */
 let rows;
 rows=(await ProjectMember.findAll({where:{userId:req.user.id},include:{model:Project,required:true}})).map(m=>({p:m.Project,role:m.role})).sort((a,b)=>a.p.createdAt-b.p.createdAt);
 const ids=rows.map(r=>r.p.id);
 const procs=ids.length?await Procedure.findAll({where:{projectId:{[Op.in]:ids}},order:[['position','ASC']]}):[];
 const chats=ids.length?await Chat.findAll({where:{projectId:{[Op.in]:ids},userId:req.user.id},order:[['position','ASC']]}):[];
 res.json({user:userView(req.user),projects:rows.map(({p,role})=>projView(p,role,procs.filter(x=>x.projectId===p.id),chats.filter(c=>c.projectId===p.id)))});
}));
app.post('/api/projects',auth,wrap(async(req,res)=>{
 const b=req.body||{};
 const name=String(b.name||'').trim().slice(0,200);if(!name)throw new HttpError(400,'Le nom du projet est obligatoire.');
 const procs=cleanProcs(b.procs),chats=cleanChats(b.chats);
 const id=sec.isUuid(b.id)?b.id:crypto.randomUUID();
 const cur=procs.some(p=>p.id===b.cur)?b.cur:procs[0].id;
 try{
  await tx(async t=>{
   await Project.create({id,name,descr:String(b.desc||'').slice(0,2000),curProc:cur,ownerId:req.user.id},{transaction:t});
   await ProjectMember.create({projectId:id,userId:req.user.id,role:'owner'},{transaction:t});
   await saveProcs(t,id,procs,req.user.id);await saveChats(t,id,req.user.id,chats);
  });
 }catch(e){if(e instanceof UniqueConstraintError)throw new HttpError(409,'Ce projet existe déjà.');throw e}
 audit(req,'project.create',id,{name});res.json({id,version:1});
}));
app.put('/api/projects/:id',auth,need('editor'),wrap(async(req,res)=>{
 const b=req.body||{},id=req.params.id;
 const procs=cleanProcs(b.procs);
 const name=String(b.name||'').trim().slice(0,200);if(!name)throw new HttpError(400,'Le nom du projet est obligatoire.');
 const out=await tx(async t=>{
  const p=await Project.findByPk(id,{transaction:t,lock:t.LOCK.UPDATE});
  if(!p)throw new HttpError(404,'Projet introuvable.');
  if(+b.baseVersion!==p.version)throw new HttpError(409,'Ce projet a été modifié ailleurs entre-temps.',{version:p.version});
  const changed=await saveProcs(t,id,procs,req.user.id);
  // seul le propriétaire renomme / change la description
  const newName=req.role==='owner'?name:p.name,newDesc=req.role==='owner'?String(b.desc||'').slice(0,2000):p.descr;
  const cur=procs.some(x=>x.id===b.cur)?b.cur:procs[0].id;
  const meta=newName!==p.name||newDesc!==p.descr||cur!==p.curProc;
  if(!changed&&!meta)return{version:p.version,changed:false};
  await p.update({name:newName,descr:newDesc,curProc:cur,version:p.version+1},{transaction:t});
  return{version:p.version,changed:true};
 });
 if(out.changed)audit(req,'project.save',id,{version:out.version,procedures:procs.length});
 res.json({version:out.version});
}));
app.put('/api/projects/:id/chats',auth,need('viewer'),wrap(async(req,res)=>{
 const chats=cleanChats((req.body||{}).chats);
 await tx(t=>saveChats(t,req.params.id,req.user.id,chats));
 res.json({ok:true});
}));
app.delete('/api/projects/:id',auth,need('owner'),wrap(async(req,res)=>{
 const p=await Project.findByPk(req.params.id);
 await Project.destroy({where:{id:req.params.id}});
 audit(req,'project.delete',req.params.id,{name:p&&p.name});res.json({ok:true});
}));
app.get('/api/projects/:id/members',auth,need('owner'),wrap(async(req,res)=>{
 const ms=await ProjectMember.findAll({where:{projectId:req.params.id},include:{model:User,required:true}});
 res.json({members:ms.map(m=>({id:m.User.id,email:m.User.email,name:m.User.name,role:m.role})).sort((a,b)=>a.name.localeCompare(b.name))});
}));
app.put('/api/projects/:id/members',auth,need('owner'),wrap(async(req,res)=>{
 const {email,role}=req.body||{};
 if(!RANK[role])throw new HttpError(400,'Rôle invalide.');
 const u=await User.findOne({where:{email:String(email||'').toLowerCase().trim()}});
 if(!u||!u.active)throw new HttpError(404,'Aucun utilisateur actif avec cette adresse. Demandez à un administrateur de créer son compte.');
 await tx(async t=>{
  const cur=await ProjectMember.findOne({where:{projectId:req.params.id,userId:u.id},transaction:t,lock:t.LOCK.UPDATE});
  if(cur&&cur.role==='owner'&&role!=='owner'){
   const n=await ProjectMember.count({where:{projectId:req.params.id,role:'owner',userId:{[Op.ne]:u.id}},transaction:t});
   if(!n)throw new HttpError(409,'Le projet doit garder au moins un propriétaire.');
  }
  await ProjectMember.upsert({projectId:req.params.id,userId:u.id,role},{transaction:t});
 });
 audit(req,'member.set',req.params.id,{email,role});res.json({ok:true});
}));
app.delete('/api/projects/:id/members/:uid',auth,need('owner'),wrap(async(req,res)=>{
 if(!sec.isUuid(req.params.uid))throw new HttpError(400,'Identifiant invalide.');
 await tx(async t=>{
  const cur=await ProjectMember.findOne({where:{projectId:req.params.id,userId:req.params.uid},transaction:t,lock:t.LOCK.UPDATE});
  if(cur&&cur.role==='owner'){
   const n=await ProjectMember.count({where:{projectId:req.params.id,role:'owner',userId:{[Op.ne]:req.params.uid}},transaction:t});
   if(!n)throw new HttpError(409,'Le projet doit garder au moins un propriétaire.');
  }
  await ProjectMember.destroy({where:{projectId:req.params.id,userId:req.params.uid},transaction:t});
 });
 audit(req,'member.remove',req.params.id,{user:req.params.uid});res.json({ok:true});
}));
app.get('/api/projects/:id/history/:proc',auth,need('viewer'),wrap(async(req,res)=>{
 const hs=await ProcedureHistory.findAll({where:{projectId:req.params.id,procId:req.params.proc},attributes:['id','savedAt'],include:{model:User,as:'saver',attributes:['email']},order:[['id','DESC']]});
 res.json({versions:hs.map(h=>({id:h.id,saved_at:h.savedAt,by:h.saver&&h.saver.email||null}))});
}));
app.get('/api/projects/:id/history/:proc/:hid',auth,need('viewer'),wrap(async(req,res)=>{
 const r=await ProcedureHistory.findOne({where:{projectId:req.params.id,procId:req.params.proc,id:+req.params.hid||0}});
 if(!r)throw new HttpError(404,'Version introuvable.');res.json({name:r.name,data:r.data,saved_at:r.savedAt});
}));
app.get('/api/audit',auth,adminOnly,wrap(async(req,res)=>{
 const ev=await AuditLog.findAll({order:[['id','DESC']],limit:200});
 const pids=[...new Set(ev.map(e=>e.projectId).filter(Boolean))];
 const names=new Map((pids.length?await Project.findAll({where:{id:{[Op.in]:pids}},attributes:['id','name']}):[]).map(p=>[p.id,p.name]));
 res.json({events:ev.map(e=>({id:e.id,ts:e.ts,user_email:e.userEmail,action:e.action,detail:e.detail,project:names.get(e.projectId)||null}))});
}));

/* ---------- Assistant IA : les clés restent sur le serveur ---------- */
app.get('/api/llm/config',auth,wrap(async(req,res)=>res.json(llm.publicView(await llm.loadCfg(),req.user.role==='admin'))));
app.put('/api/llm/config',auth,adminOnly,wrap(async(req,res)=>{
 const b=req.body||{},cfg0=await llm.loadCfg();
 if(b.active&&llm.PROVIDERS[b.active])cfg0.active=b.active;
 if(b.maxSteps!==undefined)cfg0.maxSteps=Math.max(3,Math.min(40,+b.maxSteps||14));
 if(b.allowDelete!==undefined)cfg0.allowDelete=!!b.allowDelete;
 Object.entries(b.providers||{}).forEach(([id,v])=>{
  if(!llm.PROVIDERS[id]||!v)return;
  const p=cfg0.providers[id]||(cfg0.providers[id]={});
  if(typeof v.key==='string'&&v.key.trim())p.keyEnc=sec.encrypt(v.key.trim());
  if(v.clearKey){delete p.keyEnc;p.latest='';p.list=[]}
  if(typeof v.model==='string')p.model=v.model.trim().slice(0,120);
  if(typeof v.base==='string'){const u=v.base.trim();if(u&&!/^https?:\/\//i.test(u))throw new HttpError(400,'L\'URL de base doit commencer par http:// ou https://');p.base=u.slice(0,300)}
  if(v.auto!==undefined)p.auto=!!v.auto;
  if(v.resetBad)p.bad=[];
 });
 await llm.saveCfg(cfg0);
 audit(req,'llm.config',null,{active:cfg0.active});
 res.json(llm.publicView(cfg0,true));
}));
app.post('/api/llm/models',auth,adminOnly,wrap(async(req,res)=>{
 const id=(req.body||{}).provider,cfg0=await llm.loadCfg();
 if(!llm.PROVIDERS[id])throw new HttpError(400,'Fournisseur inconnu.');
 const c=llm.resolve(cfg0,id);
 if(!c.key&&id!=='custom')throw new HttpError(400,'Enregistrez d\'abord la clé d\'API.');
 const ids=await llm.listModels(id,c);
 const p=cfg0.providers[id]||(cfg0.providers[id]={});p.list=ids.slice(0,60);
 if(c.auto)p.latest=ids.find(m=>!(p.bad||[]).includes(m))||ids[0]||p.latest;
 await llm.saveCfg(cfg0);res.json(llm.publicView(cfg0,true));
}));
app.post('/api/llm/test',auth,adminOnly,wrap(async(req,res)=>{
 const ac=new AbortController();req.on('close',()=>{if(!res.writableEnded)ac.abort()});
 const r=await llm.chat({system:'Tu réponds par un seul mot.',messages:[{role:'user',text:'Réponds uniquement : OK'}],tools:[],signal:ac.signal});
 res.json({text:(r.text||'').trim().slice(0,80)||'(réponse vide)',model:r.model});
}));
app.post('/api/llm/chat',auth,wrap(async(req,res)=>{
 const b=req.body||{};
 const role=await roleOn(req.user,b.projectId);
 if(!role||RANK[role]<RANK.editor)throw new HttpError(403,'Vous n\'avez pas le droit d\'utiliser l\'assistant pour modifier ce projet.');
 if(!limit('llm|'+req.user.id,90,60000))throw new HttpError(429,'Trop de requêtes à l\'assistant : patientez un instant.');
 if(typeof b.system!=='string'||!Array.isArray(b.messages)||b.messages.length>120)throw new HttpError(400,'Requête invalide.');
 const ac=new AbortController();res.on('close',()=>{if(!res.writableEnded)ac.abort()});
 try{
  const r=await llm.chat({system:b.system.slice(0,60000),messages:b.messages,tools:Array.isArray(b.tools)?b.tools.slice(0,40):[],signal:ac.signal});
  audit(req,'ia.call',b.projectId,{model:r.model});
  res.json(r);
 }catch(e){
  if(e.name==='AbortError')return;
  if(e instanceof llm.LlmError)throw new HttpError(e.code===401||e.code===403?502:(+e.code>=400&&+e.code<600?502:400),e.message,{code:e.code});
  throw e;
 }
}));

/* ---------- Fichiers de l'application ---------- */
app.use('/api',(req,res,next)=>next(new HttpError(404,'Route inconnue.')));
app.use(express.static(cfg.staticDir,{index:'index.html',extensions:['html']}));
app.use((err,req,res,next)=>{
 if(err.type==='entity.too.large')err=new HttpError(413,'Données trop volumineuses.');
 if(err instanceof SyntaxError&&err.status===400)err=new HttpError(400,'JSON invalide.');
 const status=err.status||500;
 if(status>=500)console.error('[erreur]',err);
 res.status(status).json({error:status>=500?'Erreur interne du serveur.':err.message,...(err.extra||{})});
});
module.exports=app;
