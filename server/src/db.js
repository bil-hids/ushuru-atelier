'use strict';
/* Accès PostgreSQL via l'ORM Sequelize */
const {Sequelize}=require('sequelize'),cfg=require('./config');
const opts={dialect:'postgres',logging:false,pool:{max:10,idle:10000},dialectOptions:cfg.pgSsl?{ssl:{require:true,rejectUnauthorized:false}}:{}};
const sequelize=cfg.databaseUrl
 ?new Sequelize(cfg.databaseUrl,opts)
 :new Sequelize(cfg.db.name,cfg.db.user,cfg.db.password,{...opts,host:cfg.db.host,port:cfg.db.port});
const tx=fn=>sequelize.transaction(fn);
module.exports={sequelize,tx,Sequelize};
