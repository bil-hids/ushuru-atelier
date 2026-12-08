'use strict';
const fs=require('fs'),path=require('path');
// Lecture minimale d'un fichier .env (sans dépendance) ; les variables d'environnement ont priorité.
function loadEnv(){
 const f=path.join(__dirname,'..','.env');
 if(!fs.existsSync(f))return;
 fs.readFileSync(f,'utf8').split(/\r?\n/).forEach(l=>{
  const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if(!m||l.trim().startsWith('#'))return;
  let v=m[2];if(/^(".*"|'.*')$/.test(v))v=v.slice(1,-1);
  if(process.env[m[1]]===undefined)process.env[m[1]]=v;
 });
}
loadEnv();
const e=process.env;
const cfg={
 port:+e.PORT||3000,
 databaseUrl:e.DATABASE_URL||'',
 db:{host:e.DB_HOST||'localhost',port:+e.DB_PORT||5432,name:e.DB_NAME||e.POSTGRES_DB||'ushuru',user:e.DB_USER||e.POSTGRES_USER||'postgres',password:e.DB_PASSWORD||e.POSTGRES_PASSWORD||''},
 pgSsl:/^(1|true|require)$/i.test(e.PGSSL||''),
 secret:e.APP_SECRET||'',
 cookieSecure:/^(1|true)$/i.test(e.COOKIE_SECURE||''),
 allowSignup:!/^(0|false|non|no)$/i.test(e.ALLOW_SIGNUP||'true'),
 sessionDays:+e.SESSION_DAYS||14,
 staticDir:e.STATIC_DIR||path.join(__dirname,'..','..','app'),
 trustProxy:/^(1|true)$/i.test(e.TRUST_PROXY||''),
 historyKeep:30
};
if(!cfg.secret||cfg.secret.length<24){
 console.error('APP_SECRET manquant ou trop court (24 caractères minimum). Il chiffre les clés d\'API en base. Voir server/.env.example.');
 process.exit(1);
}
module.exports=cfg;
