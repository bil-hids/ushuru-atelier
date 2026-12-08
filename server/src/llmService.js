'use strict';
const {Setting}=require('./models'),sec=require('./security'),core=require('./llmCore');
const {PROVIDERS,chatOnce,listModels,LlmError}=core;
const MODEL_GONE=/introuvable|no longer available|not found|does not exist|not supported|deprecated|retired/i;

async function loadCfg(){
 const row=await Setting.findByPk('llm');
 const v=(row&&row.value)||{};
 return{active:PROVIDERS[v.active]?v.active:'openai',maxSteps:+v.maxSteps||14,allowDelete:v.allowDelete!==false,providers:v.providers||{}};
}
const saveCfg=cfg=>Setting.upsert({key:'llm',value:cfg});

function resolve(cfg,id){
 const P0=PROVIDERS[id],p=cfg.providers[id]||{};
 const auto=p.auto!==false&&id!=='custom';
 return{key:p.keyEnc?sec.decrypt(p.keyEnc):'',auto,model:((auto&&p.latest)||p.model||P0.models[0]||'').trim(),base:((p.base||P0.base)||'').trim().replace(/\/+$/,'')};
}
const isReady=(cfg,id=cfg.active)=>{const c=resolve(cfg,id);return !!c.model&&!!c.base&&(!!c.key||id==='custom')};

/* Mode « plus récent » : on lit le catalogue du fournisseur et on retient le premier modèle non écarté */
async function ensureLatest(cfg,id,signal){
 const c=resolve(cfg,id);if(!c.auto||!c.key)return;
 try{
  const ids=await listModels(id,c,signal);
  if(!ids.length)return;
  const p=cfg.providers[id]||(cfg.providers[id]={});
  const best=ids.find(m=>!(p.bad||[]).includes(m))||ids[0];
  if(p.latest!==best||JSON.stringify(p.list)!==JSON.stringify(ids.slice(0,60))){p.list=ids.slice(0,60);p.latest=best;await saveCfg(cfg)}
 }catch(e){/* catalogue inaccessible : on garde le dernier connu */}
}
async function chat(args){
 const cfg=await loadCfg(),id=cfg.active;
 if(!isReady(cfg,id))throw new LlmError('Aucun modèle d\'IA n\'est configuré. Demandez à un administrateur de renseigner une clé dans les réglages de l\'assistant.','config');
 await ensureLatest(cfg,id,args.signal);
 const tried=new Set();
 for(;;){
  const c=resolve(cfg,id);
  try{const r=await chatOnce(id,c,args);r.model=PROVIDERS[id].label.split(' (')[0]+' · '+c.model;return r}
  catch(e){
   if(!c.auto||e.name==='AbortError'||!MODEL_GONE.test(e.message||''))throw e;
   const p=cfg.providers[id]||(cfg.providers[id]={});
   tried.add(c.model);p.bad=[...new Set([...(p.bad||[]),c.model])];
   const next=(p.list||[]).find(m=>!p.bad.includes(m));
   if(!next||tried.size>5){await saveCfg(cfg);throw e}
   p.latest=next;await saveCfg(cfg);
  }
 }
}
/* Vue sans secrets, pour le navigateur */
function publicView(cfg,isAdmin){
 const c=resolve(cfg,cfg.active);
 const out={active:cfg.active,label:PROVIDERS[cfg.active].label.split(' (')[0]+' · '+c.model,model:c.model,ready:isReady(cfg),maxSteps:cfg.maxSteps,allowDelete:cfg.allowDelete,canEdit:!!isAdmin};
 if(isAdmin){
  out.catalog=Object.fromEntries(Object.entries(PROVIDERS).map(([id,p])=>[id,{label:p.label,hint:p.hint,base:p.base,models:p.models}]));
  out.providers=Object.fromEntries(Object.keys(PROVIDERS).map(id=>{
   const p=cfg.providers[id]||{},r=resolve(cfg,id);
   return[id,{hasKey:!!p.keyEnc,keyTail:p.keyEnc?'••••'+r.key.slice(-4):'',model:p.model||'',base:p.base||'',auto:r.auto,latest:p.latest||'',effective:r.model,list:p.list||[],bad:p.bad||[]}];
  }));
 }
 return out;
}
module.exports={loadCfg,saveCfg,resolve,isReady,ensureLatest,chat,publicView,PROVIDERS,listModels,chatOnce,LlmError};
