/* ============================================================
   Client de l'API du serveur (cookie de session HttpOnly + en-tête anti-CSRF)
   ============================================================ */
const AUTH={user:null};
async function api(method,url,body,signal){
 let r;
 try{
  r=await fetch('/api'+url,{method,credentials:'same-origin',signal,headers:{'Content-Type':'application/json','X-Requested-With':'atelier'},body:body===undefined?undefined:JSON.stringify(body)});
 }catch(e){
  if(e.name==='AbortError')throw e;
  const err=new Error('Serveur injoignable : vérifiez votre connexion.');err.status=0;throw err;
 }
 let j=null;try{j=await r.json()}catch(e){}
 if(!r.ok){
  const err=new Error((j&&j.error)||('Erreur '+r.status));err.status=r.status;err.data=j;
  if(r.status===401&&AUTH.user&&!url.startsWith('/auth/'))sessionExpired();
  throw err;
 }
 return j;
}
