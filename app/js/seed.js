/* ============ Exemple : procédure Ituri ============ */
const SEED_V=3;
function seedProc(){
 const nodes=[],edges=[];
 const N=(id,label,type,parent,p={})=>nodes.push({id,label,type,parent:parent||null,x:0,y:0,actor:'',delai:'',taux:'',base:'',desc:'',...p});
 const E=(f,t,l='')=>edges.push({id:'e'+edges.length,from:f,to:t,label:l});
 const S=(...ids)=>ids.slice(1).forEach((x,i)=>E(ids[i],x));
 const TBD='À préciser';
 /* ---------- Niveau 0 : vue d'ensemble ---------- */
 N('id','Identification du redevable','etape',0,{actor:'Agent d\'identification',desc:'Module de gestion des contribuables : inscription dans le répertoire de tous les redevables.'});
 N('as','Assujettissement à un impôt','etape',0,{actor:'Gestionnaire',desc:'Le redevable est assujetti à un ou plusieurs impôts (IRL, IF, …) ou taxes, répétitifs ou non.'});
 N('pe','Périodicité & échéance','delai',0,{desc:'La périodicité de l\'impôt fixe les échéances de déclaration (ex. IRL : 31 janvier).'});
 N('d1','Déclaration à l\'échéance ?','decision',0);
 N('de','Déclaration','etape',0,{actor:'Redevable',desc:'Télédéclaration de l\'impôt (IRL, IF, IS…).'});
 N('pa','Paiement','etape',0,{actor:'Redevable',desc:'Paiement en banque.'});
 N('ap','Apurement','etape',0,{actor:'Receveur',desc:'Rapprochement du paiement avec la créance.'});
 N('qu','Génération de la quittance','document',0,{actor:'Système'});
 N('fin','Redevable en règle','debut',0);
 N('df','Défaillance en déclaration','etape',0,{actor:'Système',desc:'Générée automatiquement dès que l\'échéance est passée sans déclaration.'});
 N('mdd','Mise en demeure de déclarer','document',0,{actor:'Gestionnaire',delai:'8 jours'});
 N('d2','Déclaré dans le délai ?','decision',0);
 N('to','Taxation d\'office','document',0,{actor:'Gestionnaire',delai:'délai de réclamation'});
 N('amr','AMR – Avis de mise en recouvrement','document',0,{actor:'Receveur',delai:'15 jours'});
 N('d3','AMR payé ?','decision',0);
 N('mdp','Mise en demeure de payer','document',0,{actor:'Receveur',delai:'5 à 8 jours'});
 N('d4','Payé ?','decision',0);
 N('ct','Contrainte','mesure',0,{actor:'Receveur',taux:'Frais de recouvrement 3 % ou 5 %'});
 N('cm','Commandement','mesure',0,{actor:'Huissier',delai:'8 jours'});
 N('d5','Payé ?','decision',0);
 N('rf','Recouvrement forcé','mesure',0,{actor:'Receveur / Huissier'});
 E('id','as');E('as','pe');E('pe','d1');
 E('d1','de','Oui');E('de','pa');E('pa','ap');E('ap','qu');E('qu','fin');
 E('d1','df','Non');E('df','mdd');E('mdd','d2');E('d2','de','Oui');E('d2','to','Non');
 E('to','amr');E('amr','d3');E('d3','ap','Oui');E('d3','mdp','Non');
 E('mdp','d4');E('d4','ap','Oui');E('d4','ct','Non');E('ct','cm');E('cm','d5');E('d5','ap','Oui');E('d5','rf','Non');

 /* ---------- Identification ---------- */
 let n=(i,l,t,p)=>N(i,l,t,'id',p);
 n('i1','Réception de la demande d\'identification','etape',{actor:'Agent d\'identification'});
 n('i2','Collecte des pièces : identité, activité, adresse, représentant légal','etape',{desc:'Liste exacte des pièces : '+TBD});
 n('i3','Déjà inscrit au répertoire ?','decision');
 n('i4','Mise à jour de la fiche existante','etape');
 n('i5','Création de la fiche du redevable','etape',{actor:'Système'});
 n('i6','Attribution du NIF','etape',{actor:'Système'});
 n('i7','Attestation d\'identification','document',{actor:'Agent d\'identification'});
 S('i1','i2','i3');E('i3','i4','Oui');E('i3','i5','Non');E('i5','i6');E('i4','i7');E('i6','i7');

 /* ---------- Assujettissement ---------- */
 n=(i,l,t,p)=>N(i,l,t,'as',p);
 n('as1','Choix de l\'impôt / taxe (IRL, IF, …)','etape');
 n('as2','Impôt répétitif ?','decision');
 n('as3','Définir la périodicité','etape',{desc:'Mensuelle, trimestrielle ou annuelle selon l\'impôt.'});
 n('as4','Échéance unique','etape');
 n('as5','Enregistrer l\'assujettissement','etape',{desc:'Le redevable entre dans le calendrier fiscal de cet impôt.'});
 n('as6','Création des obligations déclaratives','etape',{actor:'Système'});
 n('as7','Notification d\'assujettissement','document',{actor:'Gestionnaire'});
 E('as1','as2');E('as2','as3','Oui');E('as2','as4','Non');E('as3','as5');E('as4','as5');S('as5','as6','as7');
 // niveau 3 : périodicité
 n=(i,l,t,p)=>N(i,l,t,'as3',p);
 n('p1','Périodicité de l\'impôt ?','decision');
 n('p2','Mensuelle','etape',{desc:'Échéance : '+TBD});
 n('p3','Trimestrielle','etape',{desc:'Échéance : '+TBD});
 n('p4','Annuelle','etape',{desc:'Ex. IRL : déclaration au 31 janvier.'});
 n('p5','Enregistrer la périodicité sur l\'obligation','etape',{actor:'Système'});
 E('p1','p2','Mensuelle');E('p1','p3','Trimestrielle');E('p1','p4','Annuelle');E('p2','p5');E('p3','p5');E('p4','p5');

 /* ---------- Périodicité & échéance ---------- */
 n=(i,l,t,p)=>N(i,l,t,'pe',p);
 n('pe1','Lecture de la périodicité de l\'impôt','etape',{actor:'Système'});
 n('pe2','Calcul de la date d\'échéance','delai',{desc:'Ex. IRL : 31 janvier de chaque année (votre règle). Des sources anciennes citent le 1er février : à vérifier.'});
 n('pe3','Génération de l\'agenda fiscal du redevable','etape',{actor:'Système'});
 n('pe4','Rappel avant échéance (SMS / e-mail)','document',{actor:'Système',desc:'Optionnel.'});
 n('pe5','Échéance atteinte : contrôle de la déclaration','etape',{actor:'Système'});
 S('pe1','pe2','pe3','pe4','pe5');

 /* ---------- Décision : déclaration à l'échéance ---------- */
 n=(i,l,t,p)=>N(i,l,t,'d1',p);
 n('dc1','Recherche d\'une déclaration pour la période','etape',{actor:'Système'});
 n('dc2','Déclaration trouvée à la date d\'échéance ?','decision');
 n('dc3','Dossier en règle','debut');
 n('dc4','Dossier signalé défaillant','mesure',{actor:'Système'});
 E('dc1','dc2');E('dc2','dc3','Oui');E('dc2','dc4','Non');

 /* ---------- Déclaration ---------- */
 n=(i,l,t,p)=>N(i,l,t,'de',p);
 n('de0','Accès au portail : saisie du NIF','etape',{actor:'Redevable',desc:'Le système affiche automatiquement les informations de l\'assujetti.'});
 n('de1a','Sélection de l\'exercice et de la période','etape',{actor:'Redevable'});
 n('de1','Type de déclaration ?','decision');
 n('de2','Saisie IRL','etape',{actor:'Redevable'});
 n('de3','Saisie IF','etape',{actor:'Redevable'});
 n('de4','Calcul de l\'impôt dû','etape',{actor:'Système'});
 n('de5','Ajout des annexes','etape',{actor:'Redevable'});
 n('de5b','Déclaration valide ?','decision');
 n('de5c','Relevé d\'anomalies','document',{actor:'Système'});
 n('de6','Génération du récépissé','document',{actor:'Système'});
 n('de7','Passage au paiement','etape');
 S('de0','de1a','de1');E('de1','de2','IRL');E('de1','de3','IF');E('de2','de4');E('de3','de4');S('de4','de5','de5b');
 E('de5b','de6','Oui');E('de5b','de5c','Non');E('de5c','de1a');E('de6','de7');
 // niveau 3 : IRL
 n=(i,l,t,p)=>N(i,l,t,'de2',p);
 n('ir1','Revenus locatifs bruts de la période','etape',{actor:'Redevable'});
 n('ir2','Charges / abattements déductibles','etape',{desc:'Règles : '+TBD});
 n('ir3','Base imposable','etape',{actor:'Système'});
 n('ir4','Application du taux IRL','etape',{taux:'22 % du loyer brut (à confirmer)',base:'Loi n°83-004 du 26 février 1983, art. 4 (à confirmer : texte en vigueur)',actor:'Système',desc:'Taux de 22 % sur le montant brut locatif, sur bases forfaitaires, d\'après des sources anciennes. À vérifier auprès de la DGI / de la province avant usage.'});
 n('ir4b','Retenue à la source par le locataire','etape',{taux:'20 % retenus, 2 % à payer par le propriétaire',desc:'Mécanisme cité par une source pour Kinshasa. À confirmer pour l\'Ituri.'});
 n('ir5','IRL dû','etape',{actor:'Système'});
 S('ir1','ir2','ir3','ir4','ir4b','ir5');
 // niveau 3 : IF
 n=(i,l,t,p)=>N(i,l,t,'de3',p);
 n('if1','Identification de la parcelle / du bien','etape',{actor:'Redevable'});
 n('if2','Superficie et zone / localisation','etape',{actor:'Redevable'});
 n('if3','Base de calcul','etape',{actor:'Système'});
 n('if4','Application du taux IF','etape',{taux:'Barème par m² selon le rang de la localité : '+TBD,base:'Édit provincial de l\'Ituri : '+TBD,actor:'Système',desc:'Impôt cédé aux entités décentralisées (décret-loi n°089 de 1998) : le barème doit venir de l\'édit ou de l\'arrêté provincial en vigueur. Aucun barème actuel de l\'Ituri trouvé.'});
 n('if5','IF dû','etape',{actor:'Système'});
 S('if1','if2','if3','if4','if5');

 /* ---------- Paiement ---------- */
 n=(i,l,t,p)=>N(i,l,t,'pa',p);
 n('pa1','Génération de la note de taxation / bordereau de paiement','document',{actor:'Système'});
 n('pa2','Paiement à la banque','etape',{actor:'Redevable'});
 n('pa3','Remise de la preuve de paiement','document',{actor:'Banque'});
 n('pa4','Transmission de la preuve au receveur','etape',{actor:'Redevable'});
 S('pa1','pa2','pa3','pa4');

 /* ---------- Apurement ---------- */
 n=(i,l,t,p)=>N(i,l,t,'ap',p);
 n('ap1','Réception de la preuve de paiement / relevé bancaire','etape',{actor:'Receveur'});
 n('ap2','Rapprochement avec la créance','etape',{actor:'Receveur'});
 n('ap3','Montant payé vs créance ?','decision');
 n('ap4','Apurement total','etape');
 n('ap5','Apurement partiel : reste à recouvrer','etape',{desc:'Le solde reste en recouvrement.'});
 n('ap6','Trop-perçu : restitution ou imputation','etape',{desc:'Procédure de trop-perçu : '+TBD});
 n('ap7','Passage à la quittance','etape');
 S('ap1','ap2','ap3');E('ap3','ap4','Égal');E('ap3','ap5','Inférieur');E('ap3','ap6','Supérieur');E('ap4','ap7');E('ap5','ap7');E('ap6','ap7');

 /* ---------- Quittance ---------- */
 n=(i,l,t,p)=>N(i,l,t,'qu',p);
 n('q1','Attribution du numéro de quittance','etape',{actor:'Système'});
 n('q2','Édition de la quittance','document',{actor:'Système'});
 n('q3','Remise au redevable','etape',{actor:'Receveur'});
 n('q4','Archivage au dossier du redevable','etape',{actor:'Système'});
 S('q1','q2','q3','q4');

 /* ---------- Défaillance ---------- */
 n=(i,l,t,p)=>N(i,l,t,'df',p);
 n('df1','Échéance dépassée','delai',{actor:'Système'});
 n('df2','Aucune déclaration enregistrée','etape',{actor:'Système'});
 n('df3','Liste des défaillants (par portefeuille)','document',{actor:'Système'});
 n('df4','Affectation au gestionnaire du portefeuille','etape');
 n('df5','Déclenchement de la mise en demeure de déclarer','etape');
 S('df1','df2','df3','df4','df5');

 /* ---------- Mise en demeure de déclarer ---------- */
 n=(i,l,t,p)=>N(i,l,t,'mdd',p);
 n('md1','Édition de la mise en demeure de déclarer','document',{actor:'Gestionnaire'});
 n('md2','Signature par le responsable','etape');
 n('md3','Notification contre accusé de réception','etape',{desc:'Le délai court à compter de la date de l\'accusé de réception.'});
 n('md4','Délai de réaction','delai',{delai:'8 jours',desc:'Le schéma IBP du dossier mentionne 5 jours : à harmoniser.'});
 n('md5','Déclaration reçue ?','decision');
 n('md6','Déclaration tardive : majoration','etape',{taux:'25 % (d\'après le schéma IBP)',desc:'À confirmer pour la province de l\'Ituri.'});
 n('md7','Passage à la taxation d\'office','mesure');
 S('md1','md2','md3','md4','md5');E('md5','md6','Oui');E('md5','md7','Non');

 /* ---------- Taxation d'office ---------- */
 n=(i,l,t,p)=>N(i,l,t,'to',p);
 n('t1','Évaluation d\'office de la base imposable','etape',{actor:'Gestionnaire',desc:'À partir des éléments disponibles et des recoupements.'});
 n('t2','Calcul de l\'impôt dû et des pénalités','etape',{actor:'Système'});
 n('t3','Rédaction de la notification de taxation d\'office','document',{actor:'Gestionnaire'});
 n('t4','Validation hiérarchique','etape',{actor:'Chef de bureau / chef de division / directeur'});
 n('t5','Notification au redevable contre accusé de réception','etape');
 n('t6','Délai de réclamation','delai',{delai:TBD});
 n('t7','Réclamation du redevable ?','decision');
 n('t8','Recours : examen de la réclamation (contentieux d\'assiette)','etape');
 n('t9','Taxation devenue définitive : émission de l\'AMR','mesure');
 S('t1','t2','t3','t4','t5','t6','t7');E('t7','t8','Oui');E('t7','t9','Non');

 /* ---------- AMR ---------- */
 n=(i,l,t,p)=>N(i,l,t,'amr',p);
 n('am1','Génération de l\'AMR depuis la taxation d\'office','etape',{actor:'Système'});
 n('am2','Signature par le receveur','etape',{actor:'Receveur'});
 n('am3','Notification au redevable','etape');
 n('am4','Délai de paiement','delai',{delai:'15 jours'});
 n('am5','Paiement à la banque','etape',{actor:'Redevable'});
 n('am6','AMR payé ?','decision');
 n('am7','Passage à l\'apurement','etape');
 n('am8','Relance : mise en demeure de payer','mesure');
 S('am1','am2','am3','am4','am5','am6');E('am6','am7','Oui');E('am6','am8','Non');

 /* ---------- Mise en demeure de payer ---------- */
 n=(i,l,t,p)=>N(i,l,t,'mdp',p);
 n('mp1','Constat de non-paiement de l\'AMR','etape',{actor:'Receveur'});
 n('mp2','Édition de la mise en demeure de payer','document',{actor:'Receveur'});
 n('mp3','Notification contre accusé de réception','etape');
 n('mp4','Délai de réaction','delai',{delai:'5 à 8 jours'});
 n('mp5','Payé ?','decision');
 n('mp6','Passage à l\'apurement','etape');
 n('mp7','Transmission au receveur pour contrainte','mesure');
 S('mp1','mp2','mp3','mp4','mp5');E('mp5','mp6','Oui');E('mp5','mp7','Non');

 /* ---------- Contrainte ---------- */
 n=(i,l,t,p)=>N(i,l,t,'ct',p);
 n('ct1','Calcul de la créance et des frais de recouvrement','etape',{taux:'3 % ou 5 %',desc:'Le schéma national de recouvrement du dossier IBP cite 3 % (commandement, saisie) et 5 % (vente) : à confirmer.'});
 n('ct2','Établissement de la contrainte','document',{actor:'Receveur'});
 n('ct3','Visa / signature du receveur','etape',{actor:'Receveur'});
 n('ct4','Transmission à l\'huissier','etape',{actor:'Receveur'});
 S('ct1','ct2','ct3','ct4');

 /* ---------- Commandement ---------- */
 n=(i,l,t,p)=>N(i,l,t,'cm',p);
 n('cm1','Réception de la contrainte par l\'huissier','etape',{actor:'Huissier'});
 n('cm2','Génération du commandement de payer','document',{actor:'Huissier'});
 n('cm3','Signification au redevable','etape',{actor:'Huissier'});
 n('cm4','Délai de paiement','delai',{delai:'8 jours'});
 n('cm5','Payé ?','decision');
 n('cm6','Passage à l\'apurement','etape');
 n('cm7','Procès-verbal de carence : recouvrement forcé','mesure',{actor:'Huissier'});
 S('cm1','cm2','cm3','cm4','cm5');E('cm5','cm6','Oui');E('cm5','cm7','Non');

 /* ---------- Recouvrement forcé ---------- */
 n=(i,l,t,p)=>N(i,l,t,'rf',p);
 n('rf0','Choix de la mesure de recouvrement forcé','decision');
 n('rf1','ATD – Avis à tiers détenteur','mesure');
 n('rf2','Saisie','mesure');
 n('rf3','Scellage','mesure');
 n('rf4','Apurement et clôture du recouvrement','etape',{actor:'Receveur'});
 E('rf0','rf1','ATD');E('rf0','rf2','Saisie');E('rf0','rf3','Scellage');E('rf1','rf4');E('rf2','rf4');E('rf3','rf4');
 n=(i,l,t,p)=>N(i,l,t,'rf1',p);
 n('a1','Identification des tiers détenteurs (banques, débiteurs du redevable…)','etape');
 n('a2','Émission de l\'ATD','document',{actor:'Receveur'});
 n('a3','Notification au tiers détenteur et au redevable','etape');
 n('a4','Versement par le tiers détenteur','etape');
 S('a1','a2','a3','a4');
 n=(i,l,t,p)=>N(i,l,t,'rf2',p);
 n('s1','Procès-verbal de saisie et inventaire des biens','document',{actor:'Huissier'});
 n('s2','Désignation d\'un gardien','etape');
 n('s3','Délai avant vente','delai',{delai:TBD});
 n('s4','Vente publique','mesure',{taux:'5 % (à confirmer)'});
 n('s5','Produit de la vente imputé sur la créance','etape');
 S('s1','s2','s3','s4','s5');
 n=(i,l,t,p)=>N(i,l,t,'rf3',p);
 n('c1','Constat sur les lieux','etape',{actor:'Huissier'});
 n('c2','Apposition des scellés','etape');
 n('c3','Procès-verbal de scellage','document');
 n('c4','Levée des scellés après paiement','etape');
 S('c1','c2','c3','c4');

 const p={id:'ituri',name:'Gestion des impôts – Province de l\'Ituri',nodes,edges};
 new Set(nodes.map(x=>x.parent)).forEach(par=>layoutLevel(p,par,'TB'));
 return p;
}


