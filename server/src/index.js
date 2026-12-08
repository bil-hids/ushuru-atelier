'use strict';
const cfg=require('./config'),{sequelize}=require('./db'),{migrate,User}=require('./models'),sec=require('./security'),app=require('./app');
/* Amorçage optionnel du super administrateur (déploiements) : SUPER_ADMIN_EMAIL + SUPER_ADMIN_PASSWORD. Créé seulement s'il n'existe pas. */
async function seedSuperAdmin(){
 const mail=String(process.env.SUPER_ADMIN_EMAIL||'').toLowerCase().trim(),pw=process.env.SUPER_ADMIN_PASSWORD||'';
 if(!mail||!pw)return;
 if(!sec.isEmail(mail)||sec.checkPassword(pw)){console.error('SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD invalides : compte non créé.');return}
 if(await User.findOne({where:{email:mail}}))return;
 await User.create({email:mail,name:process.env.SUPER_ADMIN_NAME||'Super administrateur',passHash:await sec.hashPassword(pw),role:'admin'});
 console.log('Compte super administrateur créé :',mail);
}
(async()=>{
 try{await migrate()}catch(e){console.error('Impossible d\'initialiser la base PostgreSQL :',e.message);process.exit(1)}
 try{await seedSuperAdmin()}catch(e){console.error('Amorçage du super administrateur impossible :',e.message)}
 const srv=app.listen(cfg.port,()=>console.log(`Atelier de procédures : http://localhost:${cfg.port}`));
 const stop=()=>srv.close(()=>sequelize.close().then(()=>process.exit(0)));
 process.on('SIGTERM',stop);process.on('SIGINT',stop);
})();
