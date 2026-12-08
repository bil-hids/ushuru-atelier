'use strict';
const crypto=require('crypto'),cfg=require('./config');
const scrypt=(pw,salt)=>new Promise((res,rej)=>crypto.scrypt(pw,salt,64,{N:16384,r:8,p:1},(e,k)=>e?rej(e):res(k)));
async function hashPassword(pw){const salt=crypto.randomBytes(16);return salt.toString('hex')+'$'+(await scrypt(pw,salt)).toString('hex')}
async function verifyPassword(pw,stored){
 const [s,h]=String(stored||'').split('$');if(!s||!h)return false;
 const k=await scrypt(pw,Buffer.from(s,'hex')),hb=Buffer.from(h,'hex');
 return hb.length===k.length&&crypto.timingSafeEqual(hb,k);
}
const newToken=()=>crypto.randomBytes(32).toString('base64url');
const sha256=s=>crypto.createHash('sha256').update(s).digest('hex');
const KEY=crypto.createHash('sha256').update('atelier-keys|'+cfg.secret).digest();
function encrypt(text){
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',KEY,iv);
 const enc=Buffer.concat([c.update(String(text),'utf8'),c.final()]);
 return [iv,c.getAuthTag(),enc].map(b=>b.toString('base64')).join('.');
}
function decrypt(blob){
 try{
  const [iv,tag,enc]=String(blob).split('.').map(x=>Buffer.from(x,'base64'));
  const d=crypto.createDecipheriv('aes-256-gcm',KEY,iv);d.setAuthTag(tag);
  return Buffer.concat([d.update(enc),d.final()]).toString('utf8');
 }catch(e){return ''}
}
function checkPassword(pw){
 if(typeof pw!=='string'||pw.length<10)return 'Le mot de passe doit faire au moins 10 caractères.';
 if(pw.length>200)return 'Mot de passe trop long.';
 return null;
}
const isEmail=s=>typeof s==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)&&s.length<=200;
const isUuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
module.exports={hashPassword,verifyPassword,newToken,sha256,encrypt,decrypt,checkPassword,isEmail,isUuid};
