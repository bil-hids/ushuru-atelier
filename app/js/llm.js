/* ============================================================
   Assistant IA côté navigateur : les appels aux fournisseurs (OpenAI, Gemini, DeepSeek, Mistral, Claude…)
   passent par le serveur, qui garde les clés. Ici : l'état public de la configuration et llmChat().
   Message : {role:'user'|'assistant'|'tool', text, toolCalls:[{id,name,args}], toolCallId, toolName, raw}
   ============================================================ */
let LLM={ready:false,label:'',model:'',active:'',maxSteps:14,allowDelete:true,canEdit:false,providers:null,catalog:null};
let AI_PROJECT=null;   // projet visé par la réponse en cours (fixé à l'envoi)
async function loadLlmConfig(){try{LLM=await api('GET','/llm/config')}catch(e){}}
const llmReady=()=>!!LLM.ready;
const llmLabel=()=>LLM.label||'IA';
async function llmChat({system,messages,tools,signal}){
 const r=await api('POST','/llm/chat',{projectId:AI_PROJECT||PR().id,system,messages,tools},signal);
 if(r.model)LLM.label=r.model;
 return r;
}
