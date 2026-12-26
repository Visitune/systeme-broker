// Cinq brokers fictifs, chacun parti d'un système vide, à l'écran.
// Chaque attente est notée sans arrêter le parcours : le bilan montre tout ce qui bloque.
import { COMPLET, E2, E4, analyse, auditer, changement, client, controle, creer, dangers, decider, demandeAnalyse, direction, documents, dossierLivraison, equiper, etudier, exercice, fic, finirRetrait, fournisseur, jour, livrer, lot, nav, nonLivrable, outils, plan, produit, reclamer, revue } from './outils-brokers.mjs';

const brokers = {
  async 'A-marque-distributeur'(o) {
    const S = o.essai;
    await S('Créer l’entreprise', () => creer(o, { societe: 'Froid Direct', activite: 'Nous achetons des surgelés et les vendons à deux enseignes, à leur marque.', stockage: 'Transporteur frigorifique extérieur.', equipe: E4 }));
    await S('Approuver et lire les documents', () => documents(o, E4)); await S('Équipe, formations, permanence', () => equiper(o, E4)); await S('Direction', () => direction(o));
    await S('Clients et contrats', async () => { for (const c of ['Enseigne Nord', 'Enseigne Sud', 'Grossiste Est']) await client(o, c); });
    await S('Produit et spécification', () => produit(o, 'Épinards surgelés', { ...COMPLET, Marque: 'Marques enseignes', Origine: 'France', Famille: 'Légumes', 'Température dirigée': 'Oui', 'Durée de vie': '24 mois' }, { Composition: 'Épinards', Listeria: '100 UFC/g', 'Poids net': '1 kg' }));
    await S('Fournisseurs', async () => { await fournisseur(o, 'Usine Verte', 'Fabricant', 'France', ['Épinards surgelés']); await fournisseur(o, 'Usine Bleue', 'Fabricant', 'France', ['Épinards surgelés']); await fournisseur(o, 'Camion Froid', 'Transporteur', 'France'); });
    await S('Étudier le produit', async () => { await etudier(o, 'Épinards surgelés', { zone: 'France', four: 'Usine Verte' }); await dangers(o, ['Légumes']); });
    await S('Noter l’analyse exigée par un client', () => demandeAnalyse(o, 'Enseigne Nord', { Produit: 'Épinards surgelés', Analyse: 'Listeria', Limite: '10 UFC/g', Rythme: 'Chaque lot' }));
    await S('Une analyse exigée absente du plan est montrée au consultant', async () => { const c = await controle(o); if (!(c['Preuve manquante'] ?? []).concat(c['À compléter'] ?? []).includes('5.2.2')) throw new Error('5.2.2 semble bon'); });
    await S('Plan de contrôle', () => plan(o, 'Épinards surgelés', 'Listeria', { 'Exigé par un client': 'Enseigne Nord', 'Limite (la plus': '10 UFC/g' }));
    let a; await S('Changement demandé par le client Nord, transmis', async () => { a = await changement(o, 'Nord abaisse la limite', 'Enseigne Nord', 'Épinards surgelés', 'Usine Verte', 'Listeria', '10 UFC/g'); });
    await S('Accepté sans preuve : impossible', async () => { await o.va(a); await o.b('Accepté').first().click(); await o.p.waitForTimeout(80); if (!await o.p.locator('dialog').count()) throw new Error('accepté d’un simple clic, sans preuve'); await o.b('Fermer').click(); });
    await S('Accepté avec la preuve, puis validé', async () => { await o.va(a); if (await o.b('Accepté').count()) await o.fenetre('Accepté', { 'Comment l’a-t-il': 'E-mail du directeur qualité', Fichier: '' }); await o.b('Valider l’affaire').click(); await o.voir(/^Validée le/); });
    await S('La demande de Nord ne change pas celle de Sud', async () => { await changement(o, 'Sud demande un autre poids', 'Enseigne Sud', 'Épinards surgelés', 'Usine Verte', 'Poids net', '750 g'); const t = await o.texte(); if (!t.includes('100 UFC/g')) throw new Error('la limite de Nord (10) s’applique maintenant à Sud'); });
    await S('Affaire impossible : la refuser', async () => { await o.fenetre('Refuser l’affaire', { 'Pourquoi': 'Format impossible chez le fabricant' }); await o.voir('Refusée'); });
    await S('Transmettre une demande au transporteur', async () => { await o.va('affaires'); await o.fenetre('Nouvelle affaire', { 'Que se passe': 'Nord veut des enregistreurs', Client: 'Enseigne Nord', Produit: 'Épinards surgelés', Fournisseur: 'Usine Verte', Détail: 'Température enregistrée' }); await o.fenetre('Ajouter une demande au prestataire', { Prestataire: 'Camion Froid', 'Ce qu’on lui demande': 'Enregistreur de température' }); await o.voir('Enregistreur de température'); });
    await S('Lots', async () => { await lot(o, 'EP-1', 'Épinards surgelés', 'Usine Verte', '1000'); await lot(o, 'EP-2', 'Épinards surgelés', 'Usine Verte', '500'); });
    await S('Lot sans l’analyse exigée : pas livrable à Nord', () => nonLivrable(o, /analyse|Listeria/i, 'EP-1', 'Enseigne Nord', '100', 'Camion Froid'));
    await S('Résultat 40 : bon pour Sud', async () => { await analyse(o, 'EP-1', 'Listeria', '40', '100', 'Oui', { Unité: 'UFC/g' }); await livrer(o, 'EP-1', 'Enseigne Sud', '300', 'Camion Froid'); });
    await S('Résultat 40 : pas livrable à Nord, limite 10', () => nonLivrable(o, /limite|Listeria/i, 'EP-1', 'Enseigne Nord', '100', 'Camion Froid'));
    await S('Livrer plus que le disponible : impossible', () => nonLivrable(o, /reste|disponible|stock/i, 'EP-1', 'Enseigne Sud', '900', 'Camion Froid'));
    let ids = []; await S('Livrer trois clients', async () => { ids.push(await livrer(o, 'EP-1', 'Grossiste Est', '200', 'Camion Froid')); await analyse(o, 'EP-2', 'Listeria', '2', '10', 'Oui', { Unité: 'UFC/g' }); ids.push(await livrer(o, 'EP-2', 'Enseigne Nord', '100', 'Camion Froid'), await livrer(o, 'EP-2', 'Enseigne Sud', '100', 'Camion Froid'), await livrer(o, 'EP-2', 'Grossiste Est', '100', 'Camion Froid')); });
    await S('Le stock suit les livraisons', async () => { await o.va('lots/EP-2'); const t = await o.texte(); if (/Écart de/.test(t) || !/200/.test(t)) throw new Error(t.match(/Écart de [^\n]*/)?.[0] ?? 'stock faux'); });
    await S('Dossiers de livraison complets', async () => { for (const i of ids) await dossierLivraison(o, i); await o.fiche('transports', { Livraison: ids[0], 'Température relevée': '-19 °C' }); });
    await S('Analyse mauvaise après livraison : suites préparées', async () => { await analyse(o, 'EP-2', 'Salmonelle', '1', '0,5', 'Non', { 'Limite de la loi': '' }); await o.b('Bloquer le lot').click(); await o.b('Préparer l’information de 3 client(s)').click(); await o.va('r/infos-client'); if ((await o.p.locator('main tbody tr').count()) < 3) throw new Error('fiches clients absentes'); });
    await S('Lot bloqué : livraison impossible', () => nonLivrable(o, /bloqué/, 'EP-2', 'Enseigne Sud', '10', 'Camion Froid'));
    await S('Supprimer la fiche ne débloque pas le lot', async () => { await o.va('r/blocages'); await o.p.locator('main tbody a').first().click(); await o.voir(/pas encore signée/); if (await o.b('Supprimer').count()) throw new Error('un blocage peut être effacé sans décision'); });
    await S('Seule une personne habilitée libère', async () => { await o.suis('Dan Moreau'); await o.b('Modifier').click(); await o.remplir(o.p.locator('main form'), { Décision: 'Libérer, produit conforme', 'Décidé par': 'Dan Moreau' }); if (!await o.p.getByRole('button', { name: /^Signer/ }).isDisabled()) throw new Error('la logistique peut libérer un lot'); });
    await S('Détruit : le lot ne redevient pas livrable', async () => { await o.suis('Bob Lenoir'); await o.remplir(o.p.locator('main form'), { Décision: 'Détruire', 'Décidé par': 'Bob Lenoir' }); await o.p.getByRole('button', { name: /^Signer/ }).click(); await o.voir(/^Signée par/); await nonLivrable(o, /bloqué|détruit/i, 'EP-2', 'Enseigne Sud', '10', 'Camion Froid'); }); await o.suis('Bob Lenoir');
    let ex; await S('Exercice de retrait commencé', async () => { ex = await exercice(o, 'EP-1'); });
    await S('Vrai retrait pendant l’exercice', async () => { await exercice(o, 'EP-1', true); await o.voir('Réel'); });
    await S('Le vrai retrait bloque le lot et prépare les fiches', async () => { await o.va('r/organisme'); if (!await o.p.locator('main tbody tr').count()) throw new Error('rien pour l’organisme certificateur'); await o.va('lots/EP-1'); await o.voir('Bloqué'); });
    await S('Finir le vrai retrait puis l’exercice', async () => { await o.va('retrait'); await o.p.getByRole('link', { name: /Retrait réel/ }).click(); await finirRetrait(o); await o.va(ex); await finirRetrait(o); await o.va('crise/exercices'); const t = await o.texte(); if (/En cours/.test(t)) throw new Error('un retrait reste ouvert'); });
    await S('Un exercice vide ne peut pas être terminé', async () => { await exercice(o, 'EP-1'); await o.b('Terminer et garder le compte rendu').click(); await o.p.waitForTimeout(80); await o.va('crise/exercices'); if (!/En cours/.test(await o.texte())) throw new Error('terminé avec zéro étape faite'); });
    await S('Questionnaire d’un distributeur', () => o.fiche('questionnaires', { Client: 'Enseigne Nord' }));
  },
  async 'B-importateur'(o) {
    const S = o.essai;
    await S('Créer l’entreprise', () => creer(o, { societe: 'Épices du Monde', activite: 'Nous importons des épices et les vendons à notre marque.', stockage: 'Entrepôt extérieur.', equipe: E4 }));
    await S('Clients', async () => { await client(o, 'Atelier Pain'); await client(o, 'Cuisine Ouest'); });
    await S('Produit', () => produit(o, 'Cumin moulu', { ...COMPLET, Marque: 'Épices du Monde', Origine: 'Inde', Famille: 'Épices', 'Durée de vie': '24 mois' }, { Composition: 'Cumin', Aflatoxines: '10 µg/kg' }));
    let u; await S('Fabricant hors Union européenne, sans certificat', async () => { u = await fournisseur(o, 'Spice Mill', 'Fabricant', 'Inde', ['Cumin moulu'], false); await fournisseur(o, 'Port Cargo', 'Transporteur', 'France'); });
    await S('Étudier le produit', async () => { await etudier(o, 'Cumin moulu', { zone: 'Inde', four: 'Spice Mill' }); await dangers(o, ['Épices']); await plan(o, 'Cumin moulu', 'Aflatoxines'); });
    await S('Lot', () => lot(o, 'CU-1', 'Cumin moulu', 'Spice Mill', '100'));
    await S('Sans accord écrit du client : pas livrable', () => nonLivrable(o, /accord écrit/, 'CU-1', 'Atelier Pain', '10', 'Port Cargo'));
    await S('Accord écrit, puis livraison', async () => { await o.va(u); await o.b('Ajouter un accord').click(); await o.p.locator('dialog select').first().selectOption({ label: 'Atelier Pain' }); await o.p.locator('dialog input[type=file]').setInputFiles(fic('accord.pdf')); await o.p.locator('dialog input[type=checkbox]').check(); await o.b('Enregistrer').click(); await o.ferme(); const id = await livrer(o, 'CU-1', 'Atelier Pain', '40', 'Port Cargo'); if (!/[Dd]ouan/.test(await o.texte())) throw new Error('douane non demandée'); await dossierLivraison(o, id); });
    await S('L’accord d’un client ne sert pas à un autre', () => nonLivrable(o, /accord écrit/, 'CU-1', 'Cuisine Ouest', '10', 'Port Cargo'));
    await S('Exception écrite par la direction, visible ensuite', async () => { await o.suis('Ana Roy'); const id = await livrer(o, 'CU-1', 'Cuisine Ouest', '10', 'Port Cargo', { 'Livrer malgré': 'Accord reçu par téléphone, écrit attendu demain' }); await o.va(`livraisons/${id}`); await o.voir(/Exception/); await o.suis('Bob Lenoir'); });
    await S('Fournisseur bloqué : pas de nouveau lot', async () => { await o.va(u); await decider(o, 'bloque'); await o.va('lots'); await o.refuse('Nouveau lot', { 'Numéro de lot': 'CU-2', Produit: 'Cumin moulu', Fournisseur: 'Spice Mill', 'Quantité achetée': '50' }, /bloqué/); });
    await S('Alerte de veille : le changement annoncé doit exister', async () => { let m = ''; await o.fiche('veille', { Décision: 'Modifier les risques ou les contrôles', 'Ce qui a été': 'Étude revue', 'Vue le': jour(1) }).catch((e) => { m = e.message; }); if (!/Aucune étude/.test(m)) throw new Error(m || 'signé alors que rien n’a changé'); });
  },
  async 'C-fruits-legumes'(o) {
    const S = o.essai;
    await S('Créer l’entreprise', () => creer(o, { societe: 'Primeurs Réunis', activite: 'Nous achetons des fruits à des producteurs et les vendons à des grossistes.', stockage: 'Transporteurs extérieurs.', equipe: E4 }));
    await S('Client', () => client(o, 'Grossiste Halles'));
    await S('Produit sans durée de vie', () => produit(o, 'Pommes', { ...COMPLET, Marque: 'Vrac', Origine: 'Italie', Famille: 'Fruits', Unité: 'colis', 'Durée de vie': 'sans' }, { Calibre: '70 mm', Résidus: '80 % de la limite légale' }));
    await S('Fournisseurs', async () => { await fournisseur(o, 'Verger Alto', 'Fabricant', 'Italie', ['Pommes']); await fournisseur(o, 'Trans Sud', 'Transporteur', 'France'); });
    await S('Analyses exigées selon les quantités', async () => { await demandeAnalyse(o, 'Grossiste Halles', { Produit: 'Pommes', Analyse: 'Résidus', Limite: '80 % de la limite légale', Rythme: 'Tous les 1000 colis', 'À refaire toutes les': '1000' }); await o.b('Mettre au plan').click(); await o.remplir(o.p.locator('main form')); await o.p.getByRole('button', { name: /^Signer/ }).click(); await o.voir(/^Signée par/); });
    await S('Vingt petits lots livrés', async () => { for (let i = 1; i <= 20; i++) { await lot(o, `PO-${i}`, 'Pommes', 'Verger Alto', '60'); await livrer(o, `PO-${i}`, 'Grossiste Halles', '60', 'Trans Sud'); } });
    await S('L’analyse due est annoncée après 1000 colis', async () => { await o.va(''); await o.voir(/Analyser : Résidus/); });
    await S('Lots entièrement livrés : aucun faux écart', async () => { await o.va('lots'); const t = await o.p.locator('main tbody').innerText(); const n = (t.match(/Bon|Aucun|✓/g) ?? []).length; if (/\b60\s+60\s+60\b/.test(t) || await o.p.locator('main tbody .pastille.attention, main tbody .pastille.danger').count()) throw new Error(`écarts affichés (${n})`); });
    let r; await S('Même réclamation trois fois', async () => { await o.va('affaires'); for (const i of [1001, 1002, 1003]) r = await reclamer(o, 'Pommes talées', 'Grossiste Halles', `L-${i}`); await o.voir(/troisième fois|déjà \d|se répète|3 fois/i); });
    await S('Problème sans cause ni action : pas terminé', async () => { await o.va(r); if (await o.b('Terminer').count() && !await o.b('Terminer').isDisabled()) throw new Error('terminable'); });
    await S('Réclamation jugée, réponse au client, envoi au fournisseur', async () => { await o.va(r); await o.fenetre('Juger', { 'Fondée': 'Oui' }); await o.fenetre('Noter la réponse au client'); await o.fenetre('Noter l’envoi au fournisseur'); await o.voir('Réponse au client'); });
    await S('Problème fournisseur sans livraison', async () => { await o.va('qualite/nouveau'); await o.p.getByLabel('Défaut fournisseur').check(); await o.p.getByLabel('En une phrase').fill('Certificat reçu en retard'); await o.p.getByRole('combobox', { name: /^Fournisseur/ }).selectOption({ label: 'Verger Alto' }); await o.b('Enregistrer').click(); await o.p.getByRole('link', { name: 'Verger Alto' }).waitFor({ timeout: 2500 }); });
    await S('Départ de la personne qui tient l’audit et les achats', async () => { await o.va('equipe'); await o.b('Départ').nth(2).click(); await o.p.locator('dialog select').selectOption({ index: 1 }); await o.b('Enregistrer').click(); await o.ferme(); });
  },
  async 'D-hygiene-emballage'(o) {
    const S = o.essai;
    await S('Créer l’entreprise', () => creer(o, { societe: 'Net et Barquettes', activite: 'Nous vendons des détergents et des barquettes à notre marque.', stockage: 'Entrepôt extérieur.', equipe: E4 }));
    await S('Client', () => client(o, 'Collectivité Centre'));
    await S('Produits', async () => { await produit(o, 'Détergent vaisselle', { ...COMPLET, Marque: 'Net', Origine: 'Belgique', Famille: 'Détergents', 'Type de produit': 'Hygiène et beauté', 'Durée de vie': 'sans' }, { Composition: 'Tensioactifs', pH: '7 maximum' }); await produit(o, 'Barquette 500 ml', { ...COMPLET, Marque: 'Net', Origine: 'France', Famille: 'Barquettes', 'Type de produit': 'Emballage', 'Durée de vie': 'sans' }, { Matière: 'PP', Migration: '10 mg/dm2' }); });
    await S('Fournisseurs', async () => { await fournisseur(o, 'Chimie Flandre', 'Fabricant', 'Belgique', ['Détergent vaisselle']); await fournisseur(o, 'Plasti Ouest', 'Fabricant', 'France', ['Barquette 500 ml']); await fournisseur(o, 'Route Centre', 'Transporteur', 'France'); });
    await S('Fraude alimentaire : ne s’applique pas au détergent', async () => { await o.va('systeme/synthese'); const t = await o.p.locator('main').innerText(); const l = t.slice(t.indexOf('Détergent vaisselle')); if (!/Sans objet|Ne s’applique pas/.test(l)) throw new Error('la fraude alimentaire est réclamée pour un détergent'); });
    await S('Fraude : demandée pour la barquette', async () => { await o.fiche('fraude', { 'Produit, ingrédient': 'Barquette 500 ml', 'Produit concerné': 'Barquette 500 ml', Fournisseur: 'Plasti Ouest' }); });
    await S('Dire qu’un point ne s’applique pas, avec la raison', async () => { await o.va('consultant'); const l = o.p.locator('main tbody tr').filter({ has: o.p.locator('strong', { hasText: /^4\.3\.4$/ }) }); await o.fenetre(l.getByRole('button', { name: 'Ne s’applique pas' }), { Pourquoi: 'Aucun aliment développé' }); if (!/Ne s’applique pas/.test(await l.innerText())) throw new Error('non gardé'); });
    await S('Un point éliminatoire ne peut pas être écarté', async () => { const l = o.p.locator('main tbody tr').filter({ has: o.p.locator('strong', { hasText: /^4\.6\.1$/ }) }); if (await l.getByRole('button', { name: 'Ne s’applique pas' }).count()) throw new Error('possible'); });
    await S('Emballage changé : preuve du premier lot demandée', async () => { let ok = false; try { await o.fiche('emballages', { Produit: 'Barquette 500 ml', 'Emballage et matériau': 'Barquette PP2', 'Dernier changement': 'Nouvelle matière, accord du client reçu' }); } catch (e) { ok = /premier lot/.test(e.message); } if (!ok) throw new Error('signé sans preuve du premier lot'); });
  },
  async 'E-negociant'(o) {
    const S = o.essai;
    await S('Créer l’entreprise', () => creer(o, { societe: 'Négoce Duo', activite: 'Nous revendons des boissons de grandes marques.', stockage: 'Aucun stock : livraison directe.', equipe: E2 }));
    await S('Approuver et lire les documents à deux', () => documents(o, E2)); await S('Équipe et formations', () => equiper(o, E2)); await S('Direction', () => direction(o));
    await S('Client', () => client(o, 'Bar Central')); await S('Produit revendu', () => produit(o, 'Soda cola 33 cl', { Situation: 'Simple revente', Marque: 'Grande marque', Origine: 'France', Famille: 'Boissons', 'Durée de vie': '12 mois' }, { Format: '33 cl', Conservation: 'Ambiant' }));
    await S('Fournisseurs', async () => { await fournisseur(o, 'Boissons SA', 'Fabricant', 'France', ['Soda cola 33 cl']); await fournisseur(o, 'Route Express', 'Transporteur', 'France'); });
    await S('Étudier le produit', async () => { await etudier(o, 'Soda cola 33 cl', { zone: 'France', four: 'Boissons SA' }); await dangers(o, ['Boissons']); await plan(o, 'Soda cola 33 cl', 'Durée de vie restante'); });
    await S('Ce client ne demande aucune analyse', async () => { await o.va('clients'); await o.p.getByRole('link', { name: 'Bar Central' }).first().click(); await o.b('Il n’en demande aucune').click(); await o.voir(/ne demande aucune analyse/); });
    let id; await S('Lot et livraison', async () => { await lot(o, 'CO-1', 'Soda cola 33 cl', 'Boissons SA', '200'); await analyse(o, 'CO-1', 'Durée de vie restante', '1', '12'); id = await livrer(o, 'CO-1', 'Bar Central', '200', 'Route Express'); await dossierLivraison(o, id); await o.fiche('transports', { Livraison: id }); });
    await S('Test de traçabilité', () => o.fiche('tracabilite', { Lot: 'CO-1', 'Quantité retrouvée': '100' }));
    await S('Réclamation et action', async () => { const u = await reclamer(o, 'Canettes cabossées', 'Bar Central', id); await o.p.getByLabel('Cause', { exact: true }).fill('Palette mal filmée'); await o.b('Ajouter').click(); await o.fenetre('Ajouter une action', { 'Que fait-on': 'Changer le filmage', 'Qui': 'Logistique' }); await o.b('C’est fait').click(); return !!u; });
    await S('Exercice de retrait complet', async () => { await exercice(o, 'CO-1'); await finirRetrait(o); });
    await S('À deux, chacun audite le travail de l’autre', () => auditer(o, 'interne').catch(async (e) => { await auditer(o, 'externe').catch(() => { throw e; }); }));
    await S('Revue de direction', () => revue(o, E2));
    await S('Jour de l’audit : depuis une livraison, tout est à trois clics', async () => { await o.va(`livraisons/${id}`); for (const [n, t] of [['CO-1', 'Son chemin'], ['Boissons SA', 'Certificats'], ['Soda cola 33 cl', 'Spécification'], ['Bar Central', 'Contact']]) { await o.va(`livraisons/${id}`); await o.p.locator('.chaine a', { hasText: n }).click(); await o.voir(t); } });
    await S('Sauvegarde', async () => { await o.va('reglages/donnees'); await o.b('Télécharger une sauvegarde').click(); await o.voir('Sauvegarde téléchargée.'); });
    await S('Aucune partie bloquée en fin d’année', async () => { const c = await controle(o); const m = (c['Preuve manquante'] ?? []).filter((n) => n !== '2.2.2'); if (m.length) throw new Error(`manquants : ${m.join(', ')}`); });
  },
};
const seul = process.argv[2]; const bilan = []; const temps = {};
await Promise.all(Object.entries(brokers).filter(([n]) => !seul || n.startsWith(seul)).map(async ([nom, f]) => {
  const c = await nav.newContext({ viewport: { width: 1366, height: 820 } }); const p = await c.newPage(); p.setDefaultTimeout(4000); const t0 = Date.now(); p.on('dialog', (d) => void d.accept('Vérifié avec le dossier')); p.on('pageerror', (e) => bilan.push([nom, 'ÉCHEC', 'erreur du programme', e.message.slice(0, 170)]));
  const o = outils(p, nom, bilan); try { await f(o); await p.screenshot({ path: `captures/brokers/${nom}.png`, fullPage: true }); } catch (e) { bilan.push([nom, 'ÉCHEC', 'parcours arrêté', String(e.message).slice(0, 170)]); } temps[nom] = Math.round((Date.now() - t0) / 1000); await c.close();
}));
await nav.close(); const ko = bilan.filter((x) => x[1] !== 'OK');
for (const n of Object.keys(temps)) { const l = bilan.filter((x) => x[0] === n); console.log(`\n${n} : ${l.filter((x) => x[1] === 'OK').length} réussis sur ${l.length} (${temps[n]} s)`); for (const x of l.filter((y) => y[1] !== 'OK')) console.log(`  ✗ ${x[2]} — ${x[3]}`); }
process.exit(ko.length ? 1 : 0);
