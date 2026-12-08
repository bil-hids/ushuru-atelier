'use strict';
const cfg=require('./config'),{sequelize}=require('./db'),{migrate}=require('./models'),app=require('./app');
(async()=>{
 try{await migrate()}catch(e){console.error('Impossible d\'initialiser la base PostgreSQL :',e.message);process.exit(1)}
 const srv=app.listen(cfg.port,()=>console.log(`Atelier de procédures : http://localhost:${cfg.port}`));
 const stop=()=>srv.close(()=>sequelize.close().then(()=>process.exit(0)));
 process.on('SIGTERM',stop);process.on('SIGINT',stop);
})();
