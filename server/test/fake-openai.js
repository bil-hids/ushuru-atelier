// Faux serveur compatible OpenAI pour tester l'assistant sans clé réelle : node test/fake-openai.js
const http=require('http');let n=0;
http.createServer((req,res)=>{
 let b='';req.on('data',d=>b+=d);req.on('end',()=>{
  res.setHeader('content-type','application/json');
  if(req.url.endsWith('/models'))return res.end(JSON.stringify({data:[{id:'fake-old',created:1},{id:'fake-new',created:9}]}));
  const j=JSON.parse(b||'{}');const last=j.messages[j.messages.length-1];
  let msg;
  if(last.role==='tool')msg={role:'assistant',content:'Fait : une étape a été ajoutée (réponse du faux modèle '+j.model+').'};
  else msg={role:'assistant',content:'Je cherche la taxation.',tool_calls:[{id:'c'+(++n),type:'function',function:{name:'chercher_noeuds',arguments:JSON.stringify({requete:'taxation'})}}]};
  res.end(JSON.stringify({choices:[{message:msg}]}));
 });
}).listen(4000,()=>console.log('faux LLM sur 4000'));
