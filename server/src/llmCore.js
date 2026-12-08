/* Connecteurs LLM côté serveur (clés jamais exposées au navigateur). Même logique que l'ancien client. */
'use strict';
const PROVIDERS={
 openai:{label:'OpenAI (ChatGPT)',kind:'openai',base:'https://api.openai.com/v1',models:['gpt-4.1','gpt-4.1-mini','gpt-4o','gpt-4o-mini'],hint:'platform.openai.com'},
 google:{label:'Google Gemini',kind:'gemini',base:'https://generativelanguage.googleapis.com/v1beta',models:['gemini-2.5-flash','gemini-2.5-pro'],hint:'aistudio.google.com'},
 deepseek:{label:'DeepSeek',kind:'openai',base:'https://api.deepseek.com',models:['deepseek-chat','deepseek-reasoner'],hint:'platform.deepseek.com'},
 mistral:{label:'Mistral',kind:'openai',base:'https://api.mistral.ai/v1',models:['mistral-large-latest','mistral-medium-latest','mistral-small-latest'],hint:'console.mistral.ai'},
 anthropic:{label:'Claude (Anthropic)',kind:'anthropic',base:'https://api.anthropic.com',models:['claude-sonnet-5-5','claude-opus-5-5','claude-haiku-5-5'],hint:'console.anthropic.com'},
 custom:{label:'Compatible OpenAI (autre)',kind:'openai',base:'',models:[],hint:'Ollama, LM Studio, OpenRouter, proxy…'}
};

class LlmError extends Error{constructor(m,code){super(m);this.code=code}}

function friendlyHttp(label,status,j,text){
 let detail='';
 if(j){const e=j.error;detail=typeof e==='string'?e:(e&&e.message)||j.message||''}
 else detail=(text||'').slice(0,160);
 const hint=status===401||status===403?'clé d\'API refusée':status===404?'modèle ou adresse introuvable':status===429?'quota ou limite de débit atteint':status===400?'requête refusée':'erreur '+status;
 return `${label} : ${hint}${detail?' — '+detail:''}`;
}
async function httpJson(url,{method='POST',headers={},body,signal,label}){
 let r;
 try{
  r=await fetch(url,{method,headers:{'Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body),signal});
 }catch(e){
  if(e.name==='AbortError')throw e;
  throw new LlmError(`${label} : impossible de joindre le serveur (réseau, blocage CORS ou URL de base incorrecte).`,'network');
 }
 const text=await r.text();let j=null;try{j=JSON.parse(text)}catch(e){}
 if(!r.ok)throw new LlmError(friendlyHttp(label,r.status,j,text),r.status);
 if(!j)throw new LlmError(`${label} : réponse illisible.`,'parse');
 return j;
}
function parseArgs(s){
 if(s&&typeof s==='object')return s;
 if(!s||!String(s).trim())return{};
 try{return JSON.parse(s)}catch(e){return{__invalid:String(s).slice(0,200)}}
}
const rid=()=>'call_'+Math.random().toString(36).slice(2,11);

/* ---------- Compatible OpenAI : OpenAI, DeepSeek, Mistral, serveurs maison ---------- */
const RESPONSES_MODELS=new Set();
async function openaiChat(label,c,system,messages,tools,signal){
 const auth=c.key?{Authorization:'Bearer '+c.key}:{};
 const mk=c.base+'|'+c.model;
 if(RESPONSES_MODELS.has(mk))return openaiResponses(label,c,auth,system,messages,tools,signal);
 const msgs=[{role:'system',content:system}];
 messages.forEach(m=>{
  if(m.role==='tool')msgs.push({role:'tool',tool_call_id:m.toolCallId,content:m.text});
  else if(m.role==='assistant'){
   const a={role:'assistant',content:m.text&&m.text.trim()?m.text:null};
   if(m.toolCalls&&m.toolCalls.length)a.tool_calls=m.toolCalls.map(t=>({id:t.id,type:'function',function:{name:t.name,arguments:JSON.stringify(t.args||{})}}));
   msgs.push(a);
  }else msgs.push({role:'user',content:m.text});
 });
 const body={model:c.model,messages:msgs};
 if(tools.length){body.tools=tools.map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:t.schema}}));body.tool_choice='auto'}
 let r;
 try{r=await httpJson(c.base+'/chat/completions',{headers:auth,body,signal,label})}
 catch(e){
  if(e instanceof LlmError&&/\/v1\/responses|reasoning_effort/.test(e.message)){RESPONSES_MODELS.add(mk);return openaiResponses(label,c,auth,system,messages,tools,signal)}
  throw e;
 }
 const msg=(r.choices&&r.choices[0]&&r.choices[0].message)||{};
 const calls=(msg.tool_calls||[]).map(t=>({id:t.id||rid(),name:t.function&&t.function.name,args:parseArgs(t.function&&t.function.arguments)}));
 return{text:msg.content||'',toolCalls:calls,raw:null};
}
/* API « Responses » d'OpenAI : modèles de raisonnement récents */
async function openaiResponses(label,c,auth,system,messages,tools,signal){
 const input=[];
 messages.forEach(m=>{
  if(m.role==='tool')input.push({type:'function_call_output',call_id:m.toolCallId,output:m.text});
  else if(m.role==='assistant'){
   if(Array.isArray(m.raw))m.raw.forEach(x=>input.push(x));
   else{
    if(m.text&&m.text.trim())input.push({role:'assistant',content:m.text});
    (m.toolCalls||[]).forEach(t=>input.push({type:'function_call',call_id:t.id,name:t.name,arguments:JSON.stringify(t.args||{})}));
   }
  }else input.push({role:'user',content:m.text});
 });
 const body={model:c.model,instructions:system,input};
 if(/^(gpt-5|o\d)/.test(c.model))body.reasoning={effort:'low'};
 if(tools.length)body.tools=tools.map(t=>({type:'function',name:t.name,description:t.description,parameters:t.schema}));
 const r=await httpJson(c.base+'/responses',{headers:auth,body,signal,label});
 let text='';const calls=[];
 (r.output||[]).forEach(it=>{
  if(it.type==='message')(it.content||[]).forEach(p=>{if(p.type==='output_text')text+=p.text});
  else if(it.type==='function_call')calls.push({id:it.call_id||rid(),name:it.name,args:parseArgs(it.arguments)});
 });
 return{text,toolCalls:calls,raw:r.output||null};
}

/* ---------- Google Gemini ---------- */
function gemSchema(s){
 if(Array.isArray(s))return s.map(gemSchema);
 if(!s||typeof s!=='object')return s;
 const o={};
 Object.keys(s).forEach(k=>{
  if(['additionalProperties','$schema','default','examples'].includes(k))return;
  o[k]=k==='properties'?Object.fromEntries(Object.entries(s[k]).map(([a,b])=>[a,gemSchema(b)])):gemSchema(s[k]);
 });
 return o;
}
async function geminiChat(label,c,system,messages,tools,signal){
 const contents=[];
 messages.forEach(m=>{
  if(m.role==='tool'){
   const part={functionResponse:{name:m.toolName,response:{result:m.text}}};
   const last=contents[contents.length-1];
   if(last&&last.role==='user'&&last._tool)last.parts.push(part);
   else contents.push({role:'user',parts:[part],_tool:true});
  }else if(m.role==='assistant'){
   if(Array.isArray(m.raw)&&m.raw.length)contents.push({role:'model',parts:m.raw});
   else{
    const parts=[];
    if(m.text&&m.text.trim())parts.push({text:m.text});
    (m.toolCalls||[]).forEach(t=>parts.push({functionCall:{name:t.name,args:t.args||{}}}));
    contents.push({role:'model',parts:parts.length?parts:[{text:' '}]});
   }
  }else contents.push({role:'user',parts:[{text:m.text}]});
 });
 const clean=contents.map(x=>({role:x.role,parts:x.parts}));
 const body={systemInstruction:{parts:[{text:system}]},contents:clean};
 if(tools.length)body.tools=[{functionDeclarations:tools.map(t=>({name:t.name,description:t.description,parameters:gemSchema(t.schema)}))}];
 const r=await httpJson(`${c.base}/models/${encodeURIComponent(c.model)}:generateContent?key=${encodeURIComponent(c.key)}`,{body,signal,label});
 const cand=r.candidates&&r.candidates[0];
 if(!cand||!cand.content){
  const why=(r.promptFeedback&&r.promptFeedback.blockReason)||(cand&&cand.finishReason)||'réponse vide';
  throw new LlmError(`${label} : ${why}`,'empty');
 }
 const parts=cand.content.parts||[];
 let text='';const calls=[];
 parts.forEach(p=>{
  if(p.functionCall)calls.push({id:rid(),name:p.functionCall.name,args:p.functionCall.args||{}});
  else if(typeof p.text==='string'&&!p.thought)text+=p.text;
 });
 return{text,toolCalls:calls,raw:parts};
}

/* ---------- Claude (Anthropic) ---------- */
async function anthropicChat(label,c,system,messages,tools,signal){
 const msgs=[];let pending=[];
 const flush=()=>{if(pending.length){msgs.push({role:'user',content:pending});pending=[]}};
 messages.forEach(m=>{
  if(m.role==='tool'){pending.push({type:'tool_result',tool_use_id:m.toolCallId,content:m.text});return}
  flush();
  if(m.role==='assistant'){
   const blocks=[];
   if(m.text&&m.text.trim())blocks.push({type:'text',text:m.text});
   (m.toolCalls||[]).forEach(t=>blocks.push({type:'tool_use',id:t.id,name:t.name,input:t.args||{}}));
   msgs.push({role:'assistant',content:blocks.length?blocks:[{type:'text',text:' '}]});
  }else msgs.push({role:'user',content:m.text});
 });
 flush();
 const body={model:c.model,max_tokens:4096,system,messages:msgs};
 if(tools.length)body.tools=tools.map(t=>({name:t.name,description:t.description,input_schema:t.schema}));
 const r=await httpJson(c.base+'/v1/messages',{headers:{'x-api-key':c.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body,signal,label});
 let text='';const calls=[];
 (r.content||[]).forEach(b=>{if(b.type==='text')text+=b.text;else if(b.type==='tool_use')calls.push({id:b.id||rid(),name:b.name,args:b.input||{}})});
 return{text,toolCalls:calls,raw:null};
}


/* c = {key, model, base} */
async function chatOnce(id,c,{system,messages,tools,signal}){
 const P0=PROVIDERS[id];
 if(!P0)throw new LlmError('Fournisseur inconnu : '+id,'config');
 if(!c.model)throw new LlmError('Aucun modèle configuré pour '+P0.label+'.','config');
 if(!c.key&&id!=='custom')throw new LlmError("Clé d'API manquante pour "+P0.label+'.','config');
 if(!c.base)throw new LlmError('URL de base manquante pour '+P0.label+'.','config');
 const label=P0.label.split(' (')[0];
 if(P0.kind==='gemini')return geminiChat(label,c,system,messages,tools||[],signal);
 if(P0.kind==='anthropic')return anthropicChat(label,c,system,messages,tools||[],signal);
 return openaiChat(label,c,system,messages,tools||[],signal);
}

const MODEL_CACHE={};
async function listModels(id,c,signal){
 const P0=PROVIDERS[id];
 if(!c.key&&id!=='custom')throw new LlmError('Renseignez d\'abord la clé d\'API.','config');
 const ck=id+'|'+c.base+'|'+c.key.length;
 if(MODEL_CACHE[ck]&&Date.now()-MODEL_CACHE[ck].t<10*60000)return MODEL_CACHE[ck].v;
 let out=[];
 if(P0.kind==='gemini'){
  const r=await httpJson(`${c.base}/models?pageSize=200&key=${encodeURIComponent(c.key)}`,{method:'GET',signal,label:P0.label});
  const ver=s=>(s.match(/\d+/g)||[]).slice(0,3).map(n=>('0000'+n).slice(-4)).join('').padEnd(12,'0')+(/pro/.test(s)?'2':/flash/.test(s)?'1':'0')+(/lite/.test(s)?'0':'1');
  out=(r.models||[]).filter(m=>/^models\/gemini/.test(m.name)&&(m.supportedGenerationMethods||[]).includes('generateContent')&&!/embed|tts|image|live|audio|aqa|imagen|veo|robotics|computer-use|learnlm|gemma|-exp|preview|-\d{3}$/i.test(m.name))
   .map(m=>m.name.replace(/^models\//,'')).sort((a,b)=>ver(b).localeCompare(ver(a)));
 }else if(P0.kind==='anthropic'){
  const r=await httpJson(c.base+'/v1/models?limit=100',{method:'GET',headers:{'x-api-key':c.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},signal,label:P0.label});
  out=(r.data||[]).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).map(m=>m.id);
 }else{
  const r=await httpJson(c.base+'/models',{method:'GET',headers:c.key?{Authorization:'Bearer '+c.key}:{},signal,label:P0.label});
  let arr=r.data||[];
  if(id==='openai')arr=arr.filter(m=>/^(gpt-|o\d|chatgpt)/i.test(m.id)&&!/embed|whisper|live|tts|transcribe|dall-e|image|audio|realtime|moderation|search|instruct|davinci|babbage|codex|computer-use|sora|-\d{4}-\d{2}-\d{2}$|-preview$/i.test(m.id));
  out=arr.sort((a,b)=>(b.created||0)-(a.created||0)).map(m=>m.id);
 }
 MODEL_CACHE[ck]={t:Date.now(),v:out};
 return out;
}

module.exports={PROVIDERS,LlmError,chatOnce,listModels,MODEL_CACHE};
