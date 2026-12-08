/* ============================================================
   Modèle « DGI » : l'administration fiscale en 15 schémas (vue d'ensemble + 14 modules).
   Règle : aucun taux ni base légale inventés → « À préciser ». Les valeurs données par le métier
   (délais, frais, sursis) sont marquées « paramétrable ».
   Chaque schéma : niveau 0 = enchaînement principal ; les nœuds-conteneurs se déplient en sous-étapes.
   Un nœud peut porter `goto` = id d'une autre procédure du projet (bouton « Ouvrir le module »).
   ============================================================ */
const SEED_DGI_V=1;
function seedDGI(){
 const TBD='À préciser',PAR='paramétrable';
 const TY={e:'etape',d:'decision',o:'document',t:'delai',m:'mesure',s:'debut'};
 const procs=[];
 const P=(id,name,fn)=>{
  const nodes=[],edges=[];
  const N=(i,label,type,parent,p={})=>nodes.push({id:i,label,type:TY[type]||type,parent:parent||null,x:0,y:0,actor:'',delai:'',taux:'',base:'',desc:'',...p});
  const E=(f,t,l='')=>edges.push({id:'e'+edges.length,from:f,to:t,label:l});
  const S=(...ids)=>ids.slice(1).forEach((x,i)=>E(ids[i],x));
  const K=par=>(i,label,type,p)=>N(i,label,type,par,p);   // enfants d'un conteneur
  const post=fn({N,E,S,K});
  const p={id,name,nodes,edges};
  new Set(nodes.map(x=>x.parent)).forEach(par=>layoutLevel(p,par,'TB'));
  if(typeof post==='function')post(nodes);
  procs.push(p);
 };

 /* ================= 0. Vue d'ensemble ================= */
 P('vue','0 · Vue d\'ensemble des modules',({N,E})=>{
  /* Socle (au-dessus de tout) */
  N('adm',`Entités administratives (province, territoires, villes, villages, adresses)`,'e',0,{goto:'adm',desc:`Découpage administratif centralisé ou décentralisé d'une province : sert aux adresses et à la localisation.`});
  N('dec',`Décentralisation de la régie (direction générale, DGE, CIS, guichets, ressorts, antennes…)`,'e',0,{goto:'dec',desc:`Organisation de la régie en entités décentralisées : on sait où se situe chaque agent et chaque dossier.`});
  N('usr',`Gestion des utilisateurs (agents, fonctions, grades, groupes, rôles, permissions)`,'e',0,{goto:'usr',desc:`Les agents de la régie deviennent les utilisateurs ; leurs droits viennent des groupes et d'ajustements individuels.`});
  /* Chaîne fiscale */
  N('rep',`Répertoire des contribuables`,'e',0,{goto:'rep',desc:`Registre de tous les contribuables : informations administratives, adresse, biens.`});
  N('gdoc',`Logs et gestion des documents`,'e',0,{goto:'gdoc',desc:`Module transversal : journal d'activité et archivage des documents.`});
  N('par',`Paramétrage (taux, banques, échéances, pénalités, délais)`,'e',0,{goto:'param',desc:`Module transversal : alimente tous les autres.`});
  N('ass',`Assujettissement`,'e',0,{goto:'ass',desc:`Lier chaque redevable aux impôts et taxes qu'il doit payer (et aux biens concernés).`});
  N('exo',`Exonération`,'e',0,{goto:'exo',desc:`Totale, partielle ou exemption : reconnue automatiquement à la déclaration.`});
  N('decl',`Déclaration, paiement, apurement, quittance`,'e',0,{goto:'decl',desc:`Cycle normal : déclaration dans le délai, paiement, apurement, quittance.`});
  N('tele',`Télédéclaration (espace du contribuable)`,'e',0,{goto:'tele',desc:`Le contribuable se connecte, déclare, paie, consulte ses titres et échange avec l'administration.`});
  N('defa',`Défaillance, mise en demeure de déclarer, taxation d'office`,'m',0,{goto:'defa',desc:`Assujettis qui n'ont pas déclaré à l'échéance.`});
  N('ctrl',`Contrôle fiscal`,'m',0,{goto:'ctrl',desc:`Programmation, avis de vérification, procès-verbal, puis taxation d'office ou redressement.`});
  N('tit',`Titres de perception (AMR, note de perception, bon à payer)`,'o',0,{goto:'recv'});
  N('recv',`Recouvrement forcé`,'m',0,{goto:'recv',desc:`Mise en demeure de payer, contrainte, commandement, ATD, saisie, scellage.`});
  N('cont',`Contentieux`,'e',0,{goto:'cont',desc:`Réclamation, décisions (dégrèvement total / partiel, rejet), sursis, recours juridictionnel.`});
  E('adm','dec',`Localisation`);E('dec','usr',`Agents rattachés`);
  E('rep','ass');E('ass','decl');
  E('exo','decl',`Exonération appliquée`);E('tele','decl',`Déclaration en ligne`);
  E('decl','defa',`Non déclaré à l'échéance`);
  E('decl','tit',`Taxe : note de perception`);
  E('defa','tit',`AMR`);
  E('ctrl','tit',`Taxation d'office ou redressement`);
  E('tit','recv',`Non payé dans le délai`);
  E('tit','cont',`Contestation`);
  E('recv','cont',`Contestation / sursis`);
  /* positions manuelles : socle en haut, chaîne fiscale au centre, modules transversaux sur les côtés */
  return ns=>{const at={adm:[-330,0],dec:[0,0],usr:[330,0],par:[-330,190],rep:[0,190],gdoc:[330,190],ass:[0,330],exo:[-330,470],decl:[0,470],tele:[330,470],defa:[-200,640],ctrl:[200,640],tit:[0,790],recv:[-200,930],cont:[200,930]};
   ns.forEach(n=>{const a=at[n.id];if(a){n.x=a[0];n.y=a[1]}})};
 });

 /* ================= 1. Répertoire des contribuables ================= */
 P('rep','1 · Répertoire des contribuables',({N,E,S,K})=>{
  N('r1',`Demande d'inscription / identification`,'e',0,{actor:`Agent d'identification`});
  N('r2',`Informations administratives et adresse`,'e',0,{desc:`Liste exacte des pièces à fournir : ${TBD}.`});
  N('r3',`Déjà inscrit au répertoire ?`,'d',0);
  N('r4',`Mise à jour de la fiche existante`,'e',0);
  N('r5',`Création de la fiche du contribuable`,'e',0,{actor:'Système'});
  N('r6',`Attribution du NIF`,'e',0,{actor:'Système'});
  N('r9',`Attestation d'identification`,'o',0,{actor:`Agent d'identification`});
  N('r7',`Biens du contribuable`,'e',0,{desc:`Un contribuable peut posséder des biens immobiliers, mobiliers (véhicules) ou des carrés miniers : ils conditionnent les impôts et taxes auxquels il est assujetti.`});
  N('r8',`Changement de propriétaire`,'e',0,{desc:`Mise à jour de la propriété d'un bien (vente et autres modes).`});
  E('r1','r2');E('r2','r3');E('r3','r4',`Oui`);E('r3','r5',`Non`);E('r5','r6');E('r4','r9');E('r6','r9');E('r9','r7');E('r7','r8',`Mutation`);
  let k=K('r2');
  k('a1',`Identité (personne physique ou morale)`,'e');k('a2',`Représentant légal`,'e');k('a3',`Activité exercée`,'e');k('a4',`Adresse (siège, établissements)`,'e');k('a5',`Contacts`,'e');
  S('a1','a2','a3','a4','a5');
  k=K('r7');
  k('b0',`Type de bien ?`,'d');
  k('b1',`Parcelle`,'e',{desc:`Bien immobilier : base de l'impôt foncier.`});
  k('b2',`Immeuble`,'e');
  k('b3',`Appartement`,'e');
  k('b4',`Véhicule`,'e',{desc:`Bien mobilier : base de la taxe vignette.`});
  k('b5',`Carré minier`,'e');
  k('b6',`Autre bien`,'e',{desc:`Autres types de biens : ${TBD}.`});
  k('b7',`Fiche du bien (références, localisation, caractéristiques)`,'e');
  k('b8',`Rattachement du bien au contribuable`,'e',{actor:'Système'});
  ['b1','b2','b3','b4','b5','b6'].forEach(b=>{E('b0',b);E(b,'b7')});
  E('b7','b8');
  k=K('r8');
  k('m0',`Mode de transfert ?`,'d');
  k('m1',`Vente`,'e');
  k('m2',`Autres modes de transfert`,'e',{desc:`À préciser avec le métier : ${TBD}.`});
  k('m3',`Justificatifs de la mutation`,'o');
  k('m4',`Mise à jour du propriétaire du bien`,'e',{actor:'Système'});
  k('m5',`Fin de l'assujettissement de l'ancien propriétaire`,'e');
  k('m6',`Assujettissement du nouveau propriétaire`,'e');
  E('m0','m1');E('m0','m2');E('m1','m3');E('m2','m3');S('m3','m4','m5','m6');
 });

 /* ================= 2. Assujettissement ================= */
 P('ass','2 · Assujettissement',({N,E,S,K})=>{
  N('a1',`Sélection du redevable`,'e',0);
  N('a2',`Choix de l'impôt ou de la taxe`,'e',0);
  N('a3',`Impôt ou taxe périodique ?`,'d',0,{desc:`Périodique = le redevable doit toujours payer à chaque période : il est « assujettissable ». Ponctuel = on paie une fois, à l'occasion d'un fait.`});
  N('a4',`Assujettissement périodique`,'e',0);
  N('a5',`Impôt ou taxe ?`,'d',0);
  N('a6',`Déterminer les biens auxquels le redevable est assujetti`,'e',0,{desc:`Pour un impôt : on détermine aussi les biens concernés (parcelles, immeubles…).`});
  N('a7',`Déterminer les taxes auxquelles le redevable est assujetti`,'e',0,{desc:`Pour une taxe : on détermine seulement les taxes.`});
  N('a8',`Enregistrer l'assujettissement`,'e',0,{actor:'Gestionnaire'});
  N('a9',`Obligations déclaratives`,'e',0,{desc:`La période n'est pas dans l'assujettissement : elle revient sur chaque déclaration.`});
  N('a10',`Notification d'assujettissement`,'o',0);
  N('a11',`Fait générateur ponctuel : pas d'assujettissement`,'s',0,{goto:'decl',desc:`Le redevable déclare et paie à l'occasion du fait. Voir le module Déclaration.`});
  E('a1','a2');E('a2','a3');E('a3','a4',`Oui`);E('a3','a11',`Non (ponctuel)`);E('a4','a5');E('a5','a6',`Impôt`);E('a5','a7',`Taxe`);E('a6','a8');E('a7','a8');S('a8','a9','a10');
  let k=K('a4');
  k('x1',`Impôts et taxes assujettissables = déclarations périodiques`,'e');
  k('x2',`Lecture de la périodicité et de l'échéance de l'impôt`,'e',{goto:'param',actor:'Système',desc:`Chaque impôt ou taxe a sa propre période de déclaration (paramétrage).`});
  k('x3',`Inscription au calendrier fiscal du redevable`,'e',{actor:'Système'});
  S('x1','x2','x3');
  k=K('a9');
  k('y1',`Une obligation par impôt ou taxe et par période`,'e',{actor:'Système'});
  k('y2',`Échéance = date limite de déclaration de la période`,'t',{desc:`Échéance par impôt : ${TBD}.`});
  k('y3',`Contrôle automatique à l'échéance`,'e',{actor:'Système'});
  k('y4',`Assujettis sans déclaration : défaillants`,'m',{goto:'defa'});
  S('y1','y2','y3','y4');
 });

 /* ================= 3. Déclaration, paiement, apurement ================= */
 P('decl','3 · Déclaration, paiement et apurement',({N,E,S,K})=>{
  N('d1',`Échéance de la période`,'t',0);
  N('d2',`Déclaration déposée dans le délai ?`,'d',0);
  N('d4',`Défaillance en déclaration`,'m',0,{goto:'defa',actor:'Système'});
  N('d3',`Impôt ou taxe ?`,'d',0);
  N('d5',`Déclaration de l'impôt`,'e',0,{actor:'Redevable'});
  N('d6',`Déclaration de la taxe`,'e',0,{actor:'Redevable'});
  N('d7',`Validation par le service d'assiette`,'e',0,{actor:`Service d'assiette`});
  N('d8',`Note de débit`,'o',0,{actor:'Système',desc:`Valider une déclaration de taxe revient à générer la note de débit.`});
  N('d9',`Ordonnancement par l'ordonnateur`,'e',0,{actor:'Ordonnateur'});
  N('d10',`Note de perception`,'o',0,{actor:'Système',delai:`8 jours minimum (${PAR})`,desc:`Titre de perception à payer, généré depuis la note de débit.`});
  N('d11',`Paiement`,'e',0,{actor:'Redevable'});
  N('d12',`Apurement`,'e',0,{actor:'Service de recouvrement'});
  N('d13',`Quittance`,'o',0,{actor:'Système'});
  N('d14',`Redevable en règle`,'s',0);
  E('d1','d2');E('d2','d3',`Oui`);E('d2','d4',`Non`);E('d3','d5',`Impôt`);E('d3','d6',`Taxe`);
  E('d5','d11');E('d6','d7');S('d7','d8','d9','d10','d11');S('d11','d12','d13','d14');
  let k=K('d5');
  k('i1',`Saisie du NIF : affichage des informations de l'assujetti`,'e');
  k('i2',`Choix de l'exercice et de la période`,'e');
  k('i3',`Exonération reconnue pour cet impôt ?`,'d',{goto:'exo'});
  k('i4',`Application du pourcentage d'exonération`,'e',{actor:'Système'});
  k('i5',`Calcul de l'impôt dû`,'e',{actor:'Système',taux:TBD,desc:`Taux et base de chaque impôt : ${TBD} (paramétrage).`});
  k('i6',`Ajout des annexes`,'e');
  k('i7',`Déclaration valide ?`,'d');
  k('i8',`Relevé d'anomalies`,'o',{actor:'Système'});
  k('i9',`Récépissé de déclaration`,'o',{actor:'Système'});
  S('i1','i2','i3');E('i3','i4',`Oui`);E('i3','i5',`Non`);E('i4','i5');S('i5','i6','i7');E('i7','i9',`Oui`);E('i7','i8',`Non`);E('i8','i2');
  k=K('d6');
  k('t1',`Saisie du fait générateur / de la taxe`,'e');
  k('t2',`Calcul de la taxe`,'e',{actor:'Système',taux:TBD});
  k('t3',`Dépôt de la déclaration de taxe`,'e');
  S('t1','t2','t3');
  k=K('d11');
  k('y1',`Choix du moyen de paiement (carte, virement…)`,'e');
  k('y2',`Paiement auprès de la banque`,'e',{actor:'Redevable'});
  k('y3',`Enregistrement du bordereau`,'e',{desc:`Banque, moyen de paiement, référence du bordereau, date du paiement.`});
  k('y4',`Pièce jointe : bordereau de paiement`,'o');
  k('y5',`Transmission au service de recouvrement`,'e',{actor:'Système'});
  S('y1','y2','y3','y4','y5');
  k=K('d12');
  k('z1',`Réception du bordereau et de sa pièce jointe`,'e');
  k('z2',`Comparaison avec le relevé de la banque`,'e',{desc:`On vérifie que le bordereau joint correspond à ce que la banque a réellement encaissé.`});
  k('z3',`Correspondance ?`,'d');
  k('z4',`Apurement de la dette`,'e');
  k('z5',`Écart : anomalie à traiter`,'m',{desc:`Traitement des écarts : ${TBD}.`});
  S('z1','z2','z3');E('z3','z4',`Oui`);E('z3','z5',`Non`);
  k=K('d13');
  k('q1',`Numéro de quittance`,'e',{actor:'Système'});
  k('q2',`Édition de la quittance`,'o');
  k('q3',`Archivage au dossier du contribuable`,'e',{goto:'gdoc'});
  S('q1','q2','q3');
 });

 /* ================= 4. Défaillance, mise en demeure, taxation d'office ================= */
 P('defa','4 · Défaillance et taxation d\'office',({N,E,S,K})=>{
  N('f1',`Échéance de déclaration passée`,'t',0);
  N('f2',`Détection des défaillants`,'e',0,{actor:'Système'});
  N('f3',`Liste des défaillants`,'o',0);
  N('f4',`Mise en demeure de déclarer`,'o',0,{actor:'Gestionnaire',delai:`8 jours (${PAR})`});
  N('f5',`Déclaration reçue dans la période de validité ?`,'d',0);
  N('f6',`Déclaration traitée normalement`,'s',0,{goto:'decl'});
  N('f7',`Taxation d'office`,'m',0,{actor:'Gestionnaire',desc:`Le document est échu : l'administration peut taxer d'office.`});
  N('f9',`Le redevable se justifie ?`,'d',0);
  N('f10',`Observations motivées`,'e',0);
  N('f8',`AMR – Avis de mise en recouvrement`,'o',0,{actor:'Receveur',delai:`15 jours (${PAR})`,desc:`Titre de perception que le redevable doit payer.`});
  N('f12',`Dossier clos : main levée`,'s',0);
  N('f15',`AMR payé dans le délai ?`,'d',0);
  N('f16',`Apurement et quittance`,'s',0,{goto:'decl'});
  N('f17',`Recouvrement forcé`,'m',0,{goto:'recv'});
  E('f1','f2');E('f2','f3');E('f3','f4');E('f4','f5');E('f5','f6',`Oui`);E('f5','f7',`Non (échu)`);
  E('f7','f9');E('f9','f10',`Oui`);E('f9','f8',`Non`);E('f10','f8',`Confirmée ou rectifiée`);E('f10','f12',`Main levée`);
  E('f8','f15');E('f15','f16',`Oui`);E('f15','f17',`Non`);
  let k=K('f2');
  k('g1',`Assujettis de l'impôt pour la période`,'e');
  k('g2',`Déclarations reçues pour la période`,'e');
  k('g3',`Rapprochement`,'e',{actor:'Système'});
  k('g4',`Assujettis sans déclaration = défaillants`,'m');
  E('g1','g3');E('g2','g3');E('g3','g4');
  k=K('f4');
  k('h1',`Édition de la mise en demeure de déclarer`,'o',{actor:'Gestionnaire'});
  k('h2',`Validation par le responsable`,'e');
  k('h3',`Notification contre accusé de réception`,'e');
  k('h4',`Période de validité du document`,'t',{delai:`8 jours (${PAR})`,desc:`Comme tout document envoyé au contribuable, il a une durée de validité. Passé ce délai, il est échu.`});
  S('h1','h2','h3','h4');
  k=K('f7');
  k('i1',`Impôt ou taxe (et bien) concerné`,'e');
  k('i2',`Période pour laquelle la déclaration était attendue`,'e');
  k('i3',`Évaluation d'office de la base`,'e',{desc:`À partir des éléments disponibles et des recoupements.`});
  k('i4',`Calcul de l'impôt et des pénalités`,'e',{actor:'Système',taux:TBD});
  k('i5',`Validation hiérarchique`,'e');
  k('i6',`Notification de taxation d'office`,'o');
  S('i1','i2','i3','i4','i5','i6');
  k=K('f10');
  k('k1',`Dépôt des éléments justificatifs`,'e',{actor:'Redevable'});
  k('k2',`Examen par l'administration`,'e');
  k('k3',`Conclusion de l'examen ?`,'d');
  k('k4',`Main levée : éléments déclarés confirmés`,'s');
  k('k5',`Confirmation de la taxation`,'e',{desc:`L'administration n'est pas convaincue : la taxation est maintenue.`});
  k('k6',`Avis rectificatif`,'o',{desc:`Une partie des éléments est exacte : on rectifie seulement certains éléments.`});
  S('k1','k2','k3');E('k3','k4',`Convaincue`);E('k3','k5',`Non convaincue`);E('k3','k6',`En partie`);
  k=K('f8');
  k('j1',`Génération de l'AMR`,'e',{actor:'Système'});
  k('j2',`Signature par le receveur`,'e');
  k('j3',`Notification au redevable`,'e');
  k('j4',`Délai de paiement`,'t',{delai:`15 jours (${PAR})`});
  S('j1','j2','j3','j4');
 });

 /* ================= 5. Contrôle fiscal ================= */
 P('ctrl','5 · Contrôle fiscal',({N,E,S,K})=>{
  N('c1',`Programmation du contrôle`,'e',0);
  N('c2',`Ordres d'émission / de mission`,'o',0);
  N('c3',`Avis de vérification`,'o',0);
  N('c4',`Contrôle sur place`,'e',0);
  N('c5',`Procès-verbal de constat`,'o',0);
  N('c6',`Conclusion du contrôle ?`,'d',0);
  N('c7',`Taxation d'office`,'m',0,{goto:'defa',desc:`Même procédure que la taxation d'office après défaillance (module 4) : AMR, observations motivées, etc.`});
  N('c8',`Redressement`,'e',0);
  N('c9',`Observations motivées du contribuable`,'e',0);
  N('c10',`Décision de l'administration`,'d',0);
  N('c11',`Main levée / clôture du contrôle`,'s',0);
  N('c12',`Confirmation du redressement`,'e',0);
  N('c13',`Avis rectificatif`,'o',0);
  N('c14',`AMR – Avis de mise en recouvrement`,'o',0,{goto:'recv',delai:`15 jours (${PAR})`});
  E('c1','c2');E('c2','c3');E('c3','c4');E('c4','c5');E('c5','c6');
  E('c6','c7',`Soupçons confirmés`);E('c6','c8',`Écarts constatés`);E('c6','c11',`Rien à signaler`);
  E('c8','c9');E('c9','c10');E('c10','c11',`Convaincue : main levée`);E('c10','c12',`Non convaincue`);E('c10','c13',`En partie`);
  E('c12','c14');E('c13','c14');
  let k=K('c1');
  k('p1',`Sélection des contribuables à contrôler`,'e');
  k('p2',`Impôts concernés par le contrôle`,'e');
  k('p3',`Exercices à contrôler`,'e',{desc:`Le contrôle peut remonter à plus de 5 ans.`});
  k('p4',`Programme de contrôle validé`,'o');
  S('p1','p2','p3','p4');
  k=K('c2');
  k('o1',`Ordre d'émission par contribuable`,'o');
  k('o2',`Désignation de l'équipe de vérification`,'e');
  k('o3',`Date de descente sur le terrain`,'t');
  S('o1','o2','o3');
  k=K('c3');
  k('v1',`Édition de l'avis de vérification`,'o',{desc:`Contenu : nom du contribuable, impôts contrôlés, années fiscales contrôlées, date du contrôle.`});
  k('v2',`Notification au contribuable`,'e',{desc:`Pour qu'il soit prêt à la date du contrôle.`});
  k('v3',`Délai entre l'avis et la descente`,'t',{delai:TBD});
  S('v1','v2','v3');
  k=K('c4');
  k('s1',`Descente dans l'entreprise`,'e');
  k('s2',`Examen de la comptabilité et des pièces`,'e');
  k('s3',`Présentation de la comptabilité ?`,'d');
  k('s4',`Recoupements`,'e');
  k('s5',`Refus de présenter la comptabilité : constat`,'m');
  S('s1','s2','s3');E('s3','s4',`Oui`);E('s3','s5',`Non`);
  k=K('c5');
  k('w1',`Rédaction du procès-verbal`,'o',{desc:`On y constate les soupçons qui motivaient le contrôle et l'ensemble des conclusions possibles (ex. refus de présenter la comptabilité).`});
  k('w2',`Conclusions du contrôle`,'e');
  k('w3',`Signature des parties`,'e');
  S('w1','w2','w3');
  k=K('c8');
  k('x1',`Notification de redressement (impôt concerné)`,'o');
  k('x2',`Calcul des droits rappelés et des pénalités`,'e',{taux:TBD});
  k('x3',`Notification au contribuable`,'e');
  k('x4',`Délai de réponse du contribuable`,'t',{delai:TBD});
  S('x1','x2','x3','x4');
  k=K('c9');
  k('y1',`Justification du contribuable`,'e',{actor:'Contribuable'});
  k('y2',`Dépôt des éléments justificatifs`,'e');
  k('y3',`Examen par l'administration`,'e');
  S('y1','y2','y3');
 });

 /* ================= 6. Recouvrement ================= */
 P('recv','6 · Recouvrement',({N,E,S,K})=>{
  N('v1',`Type de titre de perception ?`,'d',0);
  N('v2',`AMR – Avis de mise en recouvrement`,'o',0,{delai:`15 jours (${PAR})`,desc:`Issu de la taxation d'office ou du redressement.`});
  N('v3',`Note de perception`,'o',0,{delai:`8 jours minimum (${PAR})`,desc:`Issue de l'ordonnancement d'une note de débit (taxes).`});
  N('v4',`Bon à payer`,'o',0,{desc:`Amendes et pénalités.`});
  N('v5',`Titre payé dans le délai ?`,'d',0);
  N('v6',`Apurement et quittance`,'s',0,{goto:'decl'});
  N('v16',`Contestation : contentieux (sursis possible)`,'e',0,{goto:'cont'});
  N('v7',`Mise en demeure de payer`,'o',0,{actor:'Receveur'});
  N('v7b',`Payé après la mise en demeure ?`,'d',0);
  N('v8',`Contrainte`,'m',0,{actor:'Receveur'});
  N('v9',`Commandement`,'m',0,{actor:'Huissier fiscal',delai:`8 jours (${PAR})`});
  N('v9b',`Payé après le commandement ?`,'d',0);
  N('v10',`Mesures exécutoires`,'d',0);
  N('v11',`ATD – Avis à tiers détenteur`,'m',0);
  N('v12',`Saisie et vente`,'m',0);
  N('v13',`Scellage`,'m',0);
  N('v14',`Paiement : main levée`,'e',0,{desc:`Quel que soit le stade des poursuites, le paiement entraîne la main levée.`});
  E('v1','v2',`AMR`);E('v1','v3',`Note de perception`);E('v1','v4',`Bon à payer`);
  E('v2','v5');E('v3','v5');E('v4','v5');
  E('v5','v6',`Oui`);E('v5','v7',`Non`);E('v5','v16',`Contesté`);
  E('v7','v7b');E('v7b','v6',`Oui`);E('v7b','v8',`Non`);
  E('v8','v9');E('v9','v9b');E('v9b','v6',`Oui`);E('v9b','v10',`Non (8 jours écoulés)`);
  E('v10','v11',`ATD`);E('v10','v12',`Saisie`);E('v10','v13',`Scellage`);
  E('v11','v14');E('v12','v14');E('v13','v14');E('v14','v6');
  let k=K('v7');
  k('m1',`Édition de la mise en demeure de payer`,'o');
  k('m2',`Notification au contribuable`,'e');
  k('m3',`Délai de réaction`,'t',{delai:`5 à 8 jours (${PAR})`});
  k('m4',`Contribuable récidiviste (toujours en retard) ?`,'d');
  k('m5',`Pénalités : bon à payer séparé`,'o',{taux:TBD});
  k('m6',`Pas de pénalité particulière`,'e');
  S('m1','m2','m3','m4');E('m4','m5',`Oui`);E('m4','m6',`Non`);
  k=K('v8');
  k('n1',`Établissement de la contrainte`,'o',{actor:'Receveur'});
  k('n2',`Frais de poursuite`,'e',{taux:`3 % ou 5 % (${PAR})`,desc:`Pénalités de poursuite dues dès la contrainte : ${PAR}.`});
  k('n3',`Transmission à l'huissier fiscal`,'e');
  S('n1','n2','n3');
  k=K('v9');
  k('o1',`Commandement généré par l'huissier`,'o');
  k('o2',`Signification au contribuable`,'e');
  k('o3',`Délai de paiement`,'t',{delai:`8 jours, cas général (${PAR})`});
  k('o4',`Pénalités du commandement`,'e',{taux:`${PAR}`});
  S('o1','o2','o3','o4');
  k=K('v11');
  k('t1',`Identification des tiers détenteurs (banques, débiteurs du contribuable)`,'e');
  k('t2',`Émission des ATD`,'o');
  k('t3',`Notification aux tiers détenteurs`,'e',{desc:`Ils ne doivent pas payer le contribuable et indiquent ce qu'ils lui doivent.`});
  k('t4',`Versement à la régie`,'e');
  k('t5',`Pénalités de l'ATD`,'e',{taux:PAR});
  S('t1','t2','t3','t4','t5');
  k=K('v12');
  k('s1',`Ordre d'émission`,'o');
  k('s2',`Avis de passage au contribuable`,'o');
  k('s3',`Saisie sur place`,'m',{actor:'Huissier fiscal'});
  k('s4',`Procès-verbal de saisie (inventaire)`,'o');
  k('s5',`Vente des biens saisis`,'m',{desc:`Sur ordre de la justice (huissier).`});
  k('s6',`Biens vendus ?`,'d');
  k('s7',`Procès-verbal de vente`,'o');
  k('s8',`Procès-verbal de non-adjudication`,'o',{desc:`Intitulé exact du procès-verbal : à confirmer avec le métier.`});
  k('s9',`Imputation du produit sur la créance`,'e');
  S('s1','s2','s3','s4','s5','s6');E('s6','s7',`Oui`);E('s6','s8',`Non`);E('s7','s9');
  k=K('v13');
  k('c1',`Avis de scellage au contribuable`,'o');
  k('c2',`Ordre de mission`,'o');
  k('c3',`Scellage sur place`,'m');
  k('c4',`Procès-verbal de scellage`,'o');
  k('c5',`Paiement ?`,'d');
  k('c6',`Descellage`,'e');
  S('c1','c2','c3','c4','c5');E('c5','c6',`Oui`);
 });

 /* ================= 7. Contentieux ================= */
 P('cont','7 · Contentieux',({N,E,S,K})=>{
  N('n1',`Titre de perception contesté`,'s',0);
  N('n2',`Réclamation du contribuable`,'e',0);
  N('n3',`Traitement de la réclamation`,'e',0);
  N('n4',`Décision de l'administration`,'d',0);
  N('n5',`Dégrèvement total`,'e',0);
  N('n6',`Dégrèvement partiel`,'e',0);
  N('n7',`Rejet`,'e',0);
  N('n8',`Annulation complète du titre de perception`,'m',0);
  N('n9',`Annulation du titre et création d'un nouveau titre réduit`,'o',0,{desc:`Le nouveau titre ne contient que les éléments reconnus : son montant est inférieur au précédent.`});
  N('n10',`Le contribuable doit payer son titre`,'e',0,{goto:'recv'});
  N('n11',`Décision contestée ?`,'d',0);
  N('n12',`Recours juridictionnel`,'e',0);
  N('n13',`Verdict de la justice`,'d',0,{desc:`Mêmes issues possibles : rejet, dégrèvement total ou partiel.`});
  N('n14',`Décision définitive`,'s',0);
  N('s1',`Demande de sursis de recouvrement`,'e',0,{goto:'recv'});
  E('n1','n2');E('n2','n3');E('n2','s1',`Poursuites en cours`);E('s1','n3');E('n3','n4');
  E('n4','n5',`Total`);E('n4','n6',`Partiel`);E('n4','n7',`Rejet`);
  E('n5','n8');E('n6','n9');E('n7','n10');
  E('n8','n11');E('n9','n11');E('n10','n11');
  E('n11','n12',`Oui`);E('n11','n14',`Non`);E('n12','n13');E('n13','n14');
  let k=K('n2');
  k('a1',`Lettre de réclamation`,'o',{actor:'Contribuable'});
  k('a2',`Pièces justificatives (preuves, éléments de base)`,'o');
  k('a3',`Enregistrement de la réclamation`,'e');
  S('a1','a2','a3');
  k=K('n3');
  k('b1',`Examen des éléments apportés`,'e');
  k('b2',`Échanges avec le contribuable (convocation, explications)`,'e');
  k('b3',`Procès-verbaux d'audition`,'o');
  k('b4',`Proposition de décision`,'e');
  S('b1','b2','b3','b4');
  k=K('s1');
  k('c1',`Dossier à la fois en contentieux et en poursuite`,'e');
  k('c2',`Paiement de 10 % du titre ou du montant reconnu comme dû`,'e',{taux:`10 %`,desc:`Taux donné par le métier : à valider dans le paramétrage.`});
  k('c3',`Suspension des poursuites`,'m',{desc:`Plus de pénalités ni de comptage tant que le sursis dure.`});
  S('c1','c2','c3');
  k=K('n12');
  k('d1',`Saisine de la juridiction`,'e');
  k('d2',`Exposé des éléments du contribuable`,'e');
  k('d3',`Instruction et audience`,'e');
  S('d1','d2','d3');
 });

 /* ================= 8. Exonération ================= */
 P('exo','8 · Exonération',({N,E,S})=>{
  N('e1',`Demande d'exonération`,'e',0);
  N('e2',`Constitution du dossier`,'e',0,{base:`Base légale de l'exonération : ${TBD}`});
  N('e3',`Instruction`,'e',0);
  N('e4',`Décision`,'d',0);
  N('e5',`Refus`,'s',0);
  N('e6',`Type d'exonération ?`,'d',0);
  N('e7',`Exonération totale`,'e',0);
  N('e8',`Exonération partielle`,'e',0,{taux:`${TBD} (en %)`});
  N('e9',`Exemption`,'e',0);
  N('e10',`Enregistrement : contribuable, impôt, taux, durée de validité`,'e',0,{actor:'Système'});
  N('e11',`Application automatique à la déclaration`,'e',0,{goto:'decl',desc:`Quand le contribuable déclare cet impôt, le système reconnaît l'exonération et applique le pourcentage.`});
  N('e12',`Contrôle du maintien des conditions`,'e',0);
  S('e1','e2','e3','e4');E('e4','e5',`Refusée`);E('e4','e6',`Accordée`);
  E('e6','e7',`Totale`);E('e6','e8',`Partielle`);E('e6','e9',`Exemption`);
  E('e7','e10');E('e8','e10');E('e9','e10');S('e10','e11','e12');
 });

 /* ================= 9. Paramétrage ================= */
 P('param','9 · Paramétrage',({N,E,K})=>{
  N('p0',`Paramétrage de l'application`,'s',0,{desc:`Tout ce qui est « paramétrable » dans les autres modules se règle ici.`});
  const hub=(id,l,desc)=>{N(id,l,'e',0,{desc});E('p0',id)};
  hub('p1',`Taux et barèmes`,`Taux de chaque impôt et taxe : ${TBD}.`);
  hub('p2',`Banques et comptes bancaires`);
  hub('p3',`Déclarations et échéances`,`Périodicité et date limite de chaque déclaration.`);
  hub('p4',`Impôts et taxes`);
  hub('p5',`Pénalités et frais de poursuite`,`Frais de poursuite 3 % ou 5 % et pénalités par étape : paramétrables.`);
  hub('p6',`Délais des documents`,`Mise en demeure de déclarer (8 j), AMR (15 j), note de perception (8 j minimum), mise en demeure de payer (5 à 8 j), commandement (8 j) : paramétrables.`);
  hub('p7',`Sursis et exonérations`,`Pourcentage exigé pour un sursis (10 %), types d'exonération.`);
  let k=K('p1');
  k('x1',`Taux par impôt / taxe`,'e',{taux:TBD});
  k('x2',`Barèmes (selon bien, zone…)`,'e',{taux:TBD});
  k('x3',`Dates d'application des taux`,'e');
  E('x1','x2');E('x2','x3');
  k=K('p6');
  k('y1',`Mise en demeure de déclarer`,'t',{delai:`8 jours`});
  k('y2',`AMR`,'t',{delai:`15 jours`});
  k('y3',`Note de perception`,'t',{delai:`8 jours minimum`});
  k('y4',`Mise en demeure de payer`,'t',{delai:`5 à 8 jours`});
  k('y5',`Commandement`,'t',{delai:`8 jours`});
  E('y1','y2');E('y2','y3');E('y3','y4');E('y4','y5');
 });

 /* ================= 10. Logs et gestion des documents ================= */
 P('gdoc','10 · Logs et gestion des documents',({N,E,S})=>{
  N('l1',`Action de l'utilisateur ou du système`,'s',0);
  N('l2',`Journal d'activité (qui, quoi, quand)`,'e',0);
  N('l3',`Génération d'un document`,'e',0,{desc:`Mise en demeure, AMR, notes de débit et de perception, contrainte, commandement, ATD, procès-verbaux, quittances…`});
  N('l4',`Modèles de documents`,'e',0);
  N('l5',`Classement par contribuable et par dossier`,'e',0);
  N('l6',`Archivage`,'e',0,{actor:'Système'});
  N('l7',`Recherche et consultation`,'e',0);
  N('l8',`Accès selon les droits de l'utilisateur`,'e',0);
  S('l1','l2');S('l3','l5','l6','l7','l8');E('l4','l3');E('l2','l7');
 });

 /* ================= 11. Gestion des utilisateurs ================= */
 P('usr','11 · Gestion des utilisateurs',({N,E,S,K})=>{
  N('u1',`Création de l'agent de la régie`,'e',0,{desc:`Les agents de la régie sont ceux qui deviennent les utilisateurs de l'application.`});
  N('u2',`Fonction et grade de l'agent`,'e',0,{desc:`Un agent peut avoir une ou plusieurs fonctions et un grade. Listes : ${TBD}.`});
  N('u3',`Rattachement à une entité de la régie`,'e',0,{goto:'dec',desc:`Direction générale ou entité décentralisée (voir module Décentralisation).`});
  N('u4',`Création du compte utilisateur`,'e',0,{actor:'Administrateur',desc:`L'agent devient un utilisateur de l'application.`});
  N('p1',`Catalogue des permissions`,'e',0,{desc:`Toute action de l'application est une permission : chaque lecture et chaque modification.`});
  N('p2',`Création d'un groupe (rôle)`,'e',0,{actor:'Administrateur'});
  N('p3',`Affectation de permissions au groupe`,'e',0,{desc:`Un groupe regroupe des permissions.`});
  N('u5',`Affectation de l'utilisateur à un ou plusieurs groupes`,'e',0,{desc:`Un groupe peut contenir plusieurs utilisateurs ; un utilisateur peut appartenir à plusieurs groupes.`});
  N('u6',`Droit particulier pour cet utilisateur ?`,'d',0);
  N('u7',`Ajout ou retrait de permissions à l'utilisateur`,'e',0,{desc:`Droits donnés à un utilisateur précis sans groupe, ou privilèges retirés alors qu'il est dans un groupe.`});
  N('u8',`Droits effectifs de l'utilisateur`,'o',0,{desc:`Permissions des groupes, plus les ajouts individuels, moins les retraits.`});
  N('u9',`Journalisation des actions`,'e',0,{actor:'Système',goto:'gdoc'});
  E('u1','u2');E('u2','u3');E('u3','u4');E('p1','p2');E('p2','p3');E('u4','u5');E('p3','u5');
  E('u5','u6');E('u6','u7',`Oui`);E('u6','u8',`Non`);E('u7','u8');E('u8','u9');
  let k=K('p1');
  k('q1',`Permissions de lecture`,'e');k('q2',`Permissions de modification`,'e');k('q3',`Autres actions (validation, génération de documents…)`,'e',{desc:`Liste exacte : ${TBD}.`});
  S('q1','q2','q3');
 });

 /* ================= 12. Entités administratives ================= */
 P('adm','12 · Entités administratives',({N,E,S,K})=>{
  N('a1',`Création d'une entité administrative`,'s',0,{desc:`Entités centralisées ou décentralisées.`});
  N('a2',`Province`,'e',0);
  N('a3',`Territoires ou villes de la province`,'e',0);
  N('a4',`Subdivisions intermédiaires`,'e',0,{desc:`Niveaux entre territoire / ville et village : ${TBD}.`});
  N('a5',`Villages`,'e',0);
  N('a6',`Adresses`,'e',0,{desc:`Utilisées pour l'adresse des contribuables et la localisation des entités de la régie.`});
  N('a7',`Découpage administratif complet d'une province`,'o',0,{desc:`Permet de ressortir tous les découpages d'une province donnée.`});
  N('a8',`Utilisation`,'e',0,{desc:`Adresse du contribuable (répertoire) et localisation des entités décentralisées.`,goto:'rep'});
  S('a1','a2','a3','a4','a5','a6','a7','a8');
 });

 /* ================= 13. Décentralisation de la régie ================= */
 P('dec','13 · Décentralisation de la régie',({N,E,S,K})=>{
  N('d1',`Création de la régie`,'s',0,{desc:`Par exemple la DGI, ou une régie provinciale.`});
  N('d2',`Direction générale (siège)`,'e',0);
  N('d3',`Création d'une entité décentralisée`,'e',0,{desc:`Le type d'entité est paramétrable (DGE, CIS, guichet, ressort, antenne…) : on peut adapter la décentralisation à chaque régie.`});
  N('d4',`Rattachement à l'entité parente`,'e',0);
  N('d5',`Localisation sur le découpage administratif`,'e',0,{goto:'adm'});
  N('d6',`Affectation des agents à l'entité`,'e',0,{goto:'usr',desc:`À la création d'un agent ou d'un utilisateur, on indique s'il est à la direction générale ou dans une entité décentralisée.`});
  N('d7',`Dossiers et opérations situés par entité`,'e',0,{desc:`Chaque contribuable, dossier ou opération est rattaché à une entité.`});
  S('d1','d2','d3','d4','d5','d6','d7');
  let k=K('d3');
  k('t1',`Exemple DGI : DGE`,'e');k('t2',`Exemple DGI : CIS`,'e');k('t3',`Exemple Ituri : guichets`,'e');k('t4',`Exemple Ituri : ressorts`,'e');k('t5',`Exemple Ituri : antennes`,'e');
  S('t1','t2','t3','t4','t5');
 });

 /* ================= 14. Télédéclaration ================= */
 P('tele','14 · Télédéclaration (espace du contribuable)',({N,E,S,K})=>{
  N('t1',`Création de l'accès du contribuable`,'e',0,{desc:`Le contribuable est identifié au répertoire. Mode d'activation : ${TBD}.`,goto:'rep'});
  N('t2',`Connexion à l'espace contribuable`,'e',0,{actor:'Contribuable'});
  N('t3',`Espace du contribuable`,'e',0,{desc:`Espace d'interaction entre le contribuable et l'administration fiscale.`});
  N('t4',`Déclaration en ligne`,'e',0,{actor:'Contribuable',goto:'decl'});
  N('t5',`Paiement et référence du bordereau`,'e',0,{actor:'Contribuable',goto:'decl'});
  N('t6',`Consultation des titres, quittances et documents`,'e',0,{goto:'recv'});
  N('t7',`Réclamation`,'e',0,{actor:'Contribuable',goto:'cont'});
  S('t1','t2','t3');E('t3','t4');E('t3','t5');E('t3','t6');E('t3','t7');
  let k=K('t3');
  k('c1',`Mes impôts, taxes et échéances`,'e');k('c2',`Mes biens`,'e');k('c3',`Mes déclarations`,'e');k('c4',`Mes paiements`,'e');k('c5',`Échanges avec l'administration`,'e');
  S('c1','c2','c3','c4','c5');
 });

 return{name:'Ushuru',desc:`Procédures de l'administration fiscale, par module. Taux et bases légales : ${TBD}.`,procs,cur:'vue'};
}
