'use strict';
/* Modèles Sequelize (l'ORM) : tables, relations, contraintes. sync() crée les tables au démarrage. */
const {DataTypes:T}=require('sequelize'),{sequelize}=require('./db');
const def=(name,attrs,opts={})=>sequelize.define(name,attrs,{underscored:true,...opts});
const uuidPk={type:T.UUID,defaultValue:T.UUIDV4,primaryKey:true};

const User=def('User',{
 id:uuidPk,
 email:{type:T.STRING(200),allowNull:false,unique:true},        // toujours en minuscules
 name:{type:T.STRING(100),allowNull:false},
 passHash:{type:T.TEXT,allowNull:false},                         // scrypt : sel$hash
 role:{type:T.STRING(10),allowNull:false,defaultValue:'user',validate:{isIn:[['admin','user']]}},
 active:{type:T.BOOLEAN,allowNull:false,defaultValue:true},
 lastLogin:{type:T.DATE}
},{tableName:'users',updatedAt:false});

const Session=def('Session',{
 tokenHash:{type:T.STRING(64),primaryKey:true},                  // SHA-256 du jeton du cookie
 expiresAt:{type:T.DATE,allowNull:false}
},{tableName:'sessions',updatedAt:false});

const Project=def('Project',{
 id:uuidPk,
 name:{type:T.STRING(200),allowNull:false},
 descr:{type:T.TEXT,allowNull:false,defaultValue:''},
 curProc:{type:T.STRING(80)},
 version:{type:T.INTEGER,allowNull:false,defaultValue:1}          // verrou optimiste
},{tableName:'projects'});

// Droits par projet : owner (tout), editor (modifier + IA), viewer (lecture)
const ProjectMember=def('ProjectMember',{
 projectId:{type:T.UUID,primaryKey:true},
 userId:{type:T.UUID,primaryKey:true},
 role:{type:T.STRING(10),allowNull:false,validate:{isIn:[['owner','editor','viewer']]}}
},{tableName:'project_members',updatedAt:false});

const Procedure=def('Procedure',{
 projectId:{type:T.UUID,primaryKey:true},
 id:{type:T.STRING(80),primaryKey:true},                          // identifiant côté client, unique dans le projet
 name:{type:T.STRING(200),allowNull:false},
 position:{type:T.INTEGER,allowNull:false,defaultValue:0},
 data:{type:T.JSONB,allowNull:false},                             // {nodes:[], edges:[]}
 dataHash:{type:T.STRING(64),allowNull:false}
},{tableName:'procedures',createdAt:false});

// Historique : les 30 dernières versions de chaque procédure
const ProcedureHistory=def('ProcedureHistory',{
 id:{type:T.BIGINT,autoIncrement:true,primaryKey:true},
 projectId:{type:T.UUID,allowNull:false},
 procId:{type:T.STRING(80),allowNull:false},
 name:{type:T.STRING(200),allowNull:false},
 data:{type:T.JSONB,allowNull:false}
},{tableName:'procedure_history',updatedAt:false,createdAt:'savedAt',indexes:[{fields:['project_id','proc_id']}]});

// Conversations avec l'IA : privées à chaque utilisateur, rattachées à un projet
const Chat=def('Chat',{
 projectId:{type:T.UUID,primaryKey:true},
 userId:{type:T.UUID,primaryKey:true},
 id:{type:T.STRING(80),primaryKey:true},
 name:{type:T.STRING(200),allowNull:false},
 position:{type:T.INTEGER,allowNull:false,defaultValue:0},
 messages:{type:T.JSONB,allowNull:false,defaultValue:[]},
 createdMs:{type:T.BIGINT,allowNull:false},
 updatedMs:{type:T.BIGINT,allowNull:false}
},{tableName:'chats',timestamps:false});

// Réglages globaux (configuration de l'IA : les clés y sont chiffrées)
const Setting=def('Setting',{
 key:{type:T.STRING(80),primaryKey:true},
 value:{type:T.JSONB,allowNull:false}
},{tableName:'settings',timestamps:false});

const AuditLog=def('AuditLog',{
 id:{type:T.BIGINT,autoIncrement:true,primaryKey:true},
 ts:{type:T.DATE,allowNull:false,defaultValue:T.NOW},
 userId:{type:T.UUID},
 userEmail:{type:T.STRING(200)},
 projectId:{type:T.UUID},                                         // pas de clé étrangère : le journal survit à la suppression
 action:{type:T.STRING(60),allowNull:false},
 detail:{type:T.JSONB,allowNull:false,defaultValue:{}}
},{tableName:'audit_log',timestamps:false,indexes:[{fields:['ts']}]});

User.hasMany(Session,{foreignKey:{name:'userId',allowNull:false},onDelete:'CASCADE'});
Session.belongsTo(User,{foreignKey:'userId'});
Project.belongsTo(User,{as:'owner',foreignKey:'ownerId',onDelete:'SET NULL'});
Project.hasMany(ProjectMember,{foreignKey:'projectId',onDelete:'CASCADE'});
ProjectMember.belongsTo(Project,{foreignKey:'projectId'});
User.hasMany(ProjectMember,{foreignKey:'userId',onDelete:'CASCADE'});
ProjectMember.belongsTo(User,{foreignKey:'userId'});
Project.hasMany(Procedure,{foreignKey:'projectId',onDelete:'CASCADE'});
Procedure.belongsTo(Project,{foreignKey:'projectId'});
Procedure.belongsTo(User,{as:'updater',foreignKey:'updatedBy',onDelete:'SET NULL'});
ProcedureHistory.belongsTo(User,{as:'saver',foreignKey:'savedBy',onDelete:'SET NULL'});
Project.hasMany(Chat,{foreignKey:'projectId',onDelete:'CASCADE'});
User.hasMany(Chat,{foreignKey:'userId',onDelete:'CASCADE'});

const migrate=()=>sequelize.sync();
module.exports={sequelize,User,Session,Project,ProjectMember,Procedure,ProcedureHistory,Chat,Setting,AuditLog,migrate};
