// Parcours utilisateur dans Edge, sur le fichier unique ouvert comme par double-clic.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

mkdirSync('captures', { recursive: true });
const base = pathToFileURL('dist/index.html').href;
const nav = await chromium.launch({ channel: 'msedge' });
const va = (p, r) => p.goto(`${base}#/${r}`);
const voir = (p, t) => p.getByText(t).first().waitFor({ timeout: 5000 });
const piece = { name: 'bulletin.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 essai') };
const suis = async (p, nom) => { await p.getByLabel('Je suis').selectOption(nom); };
const enregistre = (p) => p.locator('.ecriture.enregistre').waitFor();
const b = (p, name) => p.getByRole('button', { name, exact: true });

const scenarios = {
  async ecrans(p) {
    await va(p, ''); await p.locator('.menu nav a').first().waitFor(); const menu = await p.locator('.menu nav a').evaluateAll((l) => l.map((x) => x.getAttribute('href').slice(2)));
    assert.equal(menu.length, 15); const onglets = new Set();
    for (const r of menu) { await va(p, r); await p.locator('h1').waitFor(); for (const x of await p.locator('.onglets a').evaluateAll((l) => l.map((y) => y.getAttribute('href').slice(2)))) onglets.add(x); }
    const tout = [...new Set([...menu, ...onglets, 'clients/lorval', 'fournisseurs/valmora', 'lots/VAL-2291', 'lots/inconnu', 'avancement', 'fournisseurs/ferrand', 'r/evaluations/nouveau/fournisseur=valmora', 'produits/tomate', 'livraisons/L-1191', 'documents/MAN-01', 'documents/PRO-14', 'audits/audit-passe', 'reglages/audits/lot', 'r/fraude/fr-huile', 'r/analyses/nouveau', 'fournisseurs/inconnu', 'r/inconnu'])]; console.log('écrans vus :', tout.length);
    for (const r of tout) {
      await va(p, r); await p.locator('h1').waitFor();
      const large = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(large <= 0, `débordement ${r}: ${large}`);
      const texte = await p.locator('body').innerText(); assert(!/\bKO\b|Exigence|\b[1-6]\.\d\.\d\b/.test(texte), `trace de norme sur ${r}`);
    }
    await va(p, ''); await p.waitForTimeout(400); await p.screenshot({ path: 'captures/accueil.png', fullPage: true });
    await p.getByLabel('Rechercher partout').fill('IFS_Valmora'); await p.keyboard.press('Enter'); await p.getByRole('heading', { name: 'Conserverie Valmora' }).waitFor();
    await va(p, 'produits/tomate'); await b(p, 'Version client').click(); assert(!(await p.locator('main').innerText()).includes('Valmora'), 'fabricant visible par le client');
  },
  async affaire(p) {
    await va(p, 'affaires/a-041'); const valider = b(p, 'Valider l’affaire'); assert(await valider.isDisabled());
    await p.screenshot({ path: 'captures/affaire.png', fullPage: true });
    await p.getByRole('checkbox', { name: /étiquette doit-elle/ }).check(); await b(p, 'Préparer l’envoi au fournisseur').click();
    const m = await p.locator('dialog textarea').inputValue(); assert(!m.includes('Lorval') && m.includes('0,8 %'), 'message fournisseur');
    await b(p, 'C’est envoyé').click(); await b(p, 'Accepté').first().click(); await p.locator('dialog textarea').fill('E-mail d’Elena Ruiz'); await b(p, 'Enregistrer').click(); await b(p, 'Refusé').first().click(); assert(await valider.isDisabled(), 'refus non traité');
    await b(p, 'Accord écrit du client reçu').click(); await p.locator('dialog input[type=file]').setInputFiles(piece); await p.locator('dialog').getByText('Gardé').waitFor(); await b(p, 'Enregistrer').click(); await valider.click(); await voir(p, /version 5/);
    await va(p, 'produits/tomate'); await voir(p, '1,0 % maximum'); await p.getByLabel('Spécification pour').selectOption({ index: 1 }); await voir(p, '0,8 % maximum'); await voir(p, 'Inox 2,5 mm'); await voir(p, /Accord du client/);
  },
  async fournisseur(p) {
    await va(p, 'fournisseurs/valmora'); await p.screenshot({ path: 'captures/fournisseur.png', fullPage: true });
    assert.equal(await p.getByRole('cell', { name: 'Non', exact: true }).count(), 3);
    await b(p, 'Ajouter un accord').click(); await p.locator('dialog select').nth(1).selectOption('poivron'); await p.locator('dialog input[type=checkbox]').check(); await p.locator('dialog input[type=file]').setInputFiles(piece); await b(p, 'Enregistrer').click();
    await p.waitForFunction(() => !document.querySelector('dialog')); assert.equal(await p.getByRole('cell', { name: 'Non', exact: true }).count(), 2);
    await b(p, 'Changer la décision').click(); await p.locator('dialog select').selectOption('bloque'); await p.locator('dialog textarea').fill('Essai'); await p.getByRole('button', { name: /Signer/ }).click();
    await p.waitForFunction(() => !document.querySelector('dialog')); assert.equal(await p.getByRole('cell', { name: 'Non', exact: true }).count(), 6);
    await va(p, 'affaires/a-041'); await voir(p, 'Ce fournisseur ne peut pas livrer.');
    await enregistre(p); await p.reload(); await voir(p, 'Ce fournisseur ne peut pas livrer.');
  },
  async reclamation(p) {
    await va(p, 'qualite/nouveau'); await p.getByLabel('En une phrase').fill('Boîtes gonflées'); await p.getByRole('combobox', { name: 'Client', exact: true }).selectOption('tadier'); await p.getByLabel(/Livraison concernée/).selectOption('L-1184'); await p.getByLabel('Risque pour la santé').check(); await b(p, 'Enregistrer').click();
    await voir(p, 'Conserverie Valmora'); await p.getByLabel('Cause', { exact: true }).fill('Fuite au sertissage'); await b(p, 'Ajouter').click();
    await b(p, 'Ajouter une action').click(); await p.getByLabel('Que fait-on ?').fill('Trier le stock'); await p.getByRole('combobox', { name: 'Qui ?' }).selectOption('Logistique'); await b(p, 'Enregistrer').click(); await b(p, 'C’est fait').click(); await voir(p, /À vérifier le/); assert.equal(await b(p, 'Efficace').count(), 0, 'vérifiable le jour même');
    await p.screenshot({ path: 'captures/reclamation.png', fullPage: true });
    await p.getByRole('link', { name: /préparer un retrait/ }).click(); await voir(p, 'Où est le produit ?'); assert.equal(await p.getByRole('combobox', { name: 'Lot', exact: true }).inputValue(), 'VAL-2291');
    await va(p, 'qualite/P-018'); await b(p, 'Efficace').click(); assert(await b(p, 'Terminer').isDisabled(), 'fournisseur pas prévenu'); await b(p, 'Noter l’envoi au fournisseur').click(); await p.locator('dialog textarea').fill('E-mail avec photos'); await b(p, 'Enregistrer').click(); await b(p, 'Terminer').click(); await voir(p, 'Terminé');
  },
  async retrait(p) {
    await va(p, 'retrait/VAL-2291'); await voir(p, '99 %'); assert(await b(p, 'Faire un exercice').isDisabled()); await p.getByLabel('Pourquoi ?').fill('Corps étranger'); await b(p, 'Faire un exercice').click();
    await p.getByRole('checkbox', { name: 'Réunir l’équipe de crise' }).check(); await p.getByLabel(/retrouvée, Enseigne/).fill('9999'); await voir(p, '640 retrouvés sur 1008');
    assert((await p.locator('textarea.message').inputValue()).startsWith('EXERCICE')); await p.screenshot({ path: 'captures/retrait.png', fullPage: true });
    const fin = b(p, 'Terminer et garder le compte rendu'); await fin.click(); await p.locator('[role=alert]').waitFor(); for (const x of await p.locator('.etapes input[type=checkbox]').all()) await x.check(); for (const x of await p.locator('input[aria-label^="Quantité retrouvée"]').all()) await x.fill('100'); await p.getByLabel('Conclusion', { exact: true }).fill('Tous joints'); await p.getByLabel('Ce qu’il faut améliorer', { exact: true }).fill('Numéros'); await fin.click(); await voir(p, /terminé le/); await va(p, 'retrait'); await voir(p, 'Déjà faits');
  },
  async editeurs(p) {
    await va(p, 'systeme/diagrammes'); await p.locator('.react-flow__node').first().waitFor(); await p.waitForTimeout(500); assert.equal(await p.locator('.react-flow__edge').count(), 9);
    await p.screenshot({ path: 'captures/diagramme.png', fullPage: true });
    await p.locator('.barre .mini-stockage').dragTo(p.locator('.toile'), { targetPosition: { x: 90, y: 90 } }); assert.equal(await p.locator('.react-flow__node').count(), 11);
    await p.getByLabel('Texte').fill('Contrôle visuel'); await p.waitForTimeout(450); // au rythme d'une personne : une saisie puis une flèche = deux annulations
    const h = async (n, c) => { const r = await p.locator('.react-flow__node', { hasText: n }).locator(`.react-flow__handle[data-handleid=${c}]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const de = await h('Contrôle visuel', 'r'), vers = await h('Transmettre la spécification', 'l'); await p.mouse.move(...de); await p.mouse.down(); await p.mouse.move(...vers, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400); assert.equal(await p.locator('.react-flow__edge').count(), 10, 'flèche créée');
    await b(p, 'Annuler').click(); assert.equal(await p.locator('.react-flow__edge').count(), 9, 'annuler'); await b(p, 'Aligner').click(); await p.waitForTimeout(500); await p.screenshot({ path: 'captures/diagramme2.png', fullPage: true });
    const cadre = p.waitForEvent('frameattached'); await p.evaluate(() => { window.print = () => {}; }); await b(p, 'Imprimer ou PDF').click(); await cadre;
    const html = await p.locator('iframe[title=Impression]').getAttribute('srcdoc'); assert(html.includes('Contrôle visuel') && html.includes('Comptoir Albérac'), 'impression');
    const q = await p.context().newPage(); await q.setContent(html); await q.screenshot({ path: 'captures/impression.png', fullPage: true }); await q.close();
    await p.getByRole('link', { name: 'Revoir l’étude de risques' }).click(); await voir(p, 'Nouvelle étape : Contrôle visuel');
    await b(p, 'Ajouter un danger').last().click(); await p.getByLabel('Partir de la bibliothèque').selectOption('5'); await p.getByLabel('Danger grave, Fréquent', { exact: true }).click(); await p.getByLabel('Pourquoi cette note ?').fill('Essai'); await p.getByRole('group', { name: /étape plus loin/ }).getByLabel('Non').check(); await p.getByRole('group', { name: /mesurer une limite/ }).getByLabel('Oui').check(); await p.locator('dialog').getByText('Point critique', { exact: true }).waitFor(); for (const [n, v] of [[/À quel rythme/, 'Chaque lot'], [/Qui s’en occupe/, 'Qualité'], [/Comment vérifie-t-on/, 'Audit annuel']]) await p.locator('dialog').getByLabel(n).fill(v); await p.getByLabel('Probabilité quand la mesure fonctionne').selectOption('1'); await p.getByLabel(/^Relier à/).selectOption({ index: 1 }); await p.screenshot({ path: 'captures/danger.png' });
    await p.getByLabel(/limite est dépassée/).fill('Trier'); await b(p, 'Enregistrer').click(); await b(p, 'Valider l’étude').click(); await voir(p, /Validée le/); await p.screenshot({ path: 'captures/risques.png', fullPage: true });
    await va(p, 'systeme/diagrammes'); await p.locator('.react-flow__node', { hasText: 'Stockage' }).first().click(); await b(p, 'Supprimer').click(); await va(p, 'systeme/risques'); await voir(p, 'Étape supprimée : Stockage');
  },
};
Object.assign(scenarios, {
  async documents(p) {
    await va(p, 'documents'); await p.screenshot({ path: 'captures/documents.png', fullPage: true }); await va(p, 'documents/PRO-13'); await b(p, 'Modifier').click(); await p.getByLabel('Pourquoi changer ce document ?').fill('Délai précisé'); await b(p, 'Commencer').click();
    const z = p.getByRole('textbox', { name: 'Texte du document' }); await z.click(); await p.keyboard.press('Control+End'); await p.keyboard.press('Enter'); await b(p, 'Titre').click(); await p.keyboard.type('Délai'); await p.keyboard.press('Enter'); await p.keyboard.type('Réponse en 5 jours. Suivi : '); await p.getByLabel('Insérer', { exact: true }).selectOption('{{Achats}}'); await p.keyboard.press('Enter'); await b(p, 'Tableau').click(); await p.keyboard.type('Cas'); await p.waitForTimeout(200); await p.screenshot({ path: 'captures/editeur.png', fullPage: true });
    await b(p, 'Envoyer en relecture').click(); await p.getByRole('button', { name: /Comparer/ }).click(); await voir(p, /Ajouté : Réponse en 5 jours/);
    await b(p, 'Approuver').click(); await b(p, 'Approuver et mettre en vigueur').click(); await voir(p, 'L’auteur ne peut pas approuver'); await b(p, 'Fermer').click(); await suis(p, 'Claire Morel'); await b(p, 'Approuver').click(); await b(p, 'Approuver et mettre en vigueur').click();
    await p.waitForFunction(() => !document.querySelector('dialog')); await p.getByRole('button', { name: 'Lire', exact: true }).click(); await voir(p, /Suivi : Sofia Lopez/); await p.locator('.feuille th', { hasText: 'Cas' }).waitFor(); await b(p, 'J’ai lu').click(); assert.equal(await p.getByText('Attendu', { exact: true }).count(), 3); await b(p, 'Version 1').click(); await voir(p, 'Ancienne version.');
    await va(p, 'documents/MAN-01'); await p.locator('.feuille svg').waitFor(); await p.locator('.feuille .orga').waitFor(); await p.screenshot({ path: 'captures/manuel.png', fullPage: true });
    await va(p, 'documents'); await b(p, 'Nouveau document').click(); await p.getByLabel('Titre').fill('Essai'); await p.getByLabel('Sujet').fill('Test'); await b(p, 'Créer le brouillon').click(); await voir(p, /PRO-19/);
  },
  async registres(p) {
    await va(p, 'r/formations/nouveau'); const signer = p.getByRole('button', { name: /Signer/ }); assert(await signer.isDisabled());
    await p.getByRole('combobox', { name: /^Formation/ }).selectOption('pg-probleme'); await p.getByLabel('Durée').fill('2 h'); await p.getByLabel('Formateur').fill('Karim Benali'); await p.getByLabel('Contenu vu').fill('Blocage'); await p.getByRole('group', { name: 'Participants' }).getByLabel('Hugo Petit').check();
    await p.getByRole('combobox', { name: /vérifié/ }).selectOption('Exercice'); await p.getByRole('combobox', { name: 'Résultat', exact: true }).selectOption('Acquis'); await p.getByLabel('Détail du résultat').fill('Cas réussi'); assert(await signer.isDisabled(), 'signature du participant exigée'); await p.screenshot({ path: 'captures/fiche.png', fullPage: true });
    await p.getByRole('group', { name: /Ont signé/ }).getByLabel('Hugo Petit').check(); assert(await signer.isDisabled()); await p.locator('main form input[type=file]').setInputFiles(piece); await p.locator('main form').getByText('Gardé').waitFor(); await signer.click(); await voir(p, /Signée par Karim/); await va(p, 'equipe/formations'); assert.equal(await p.getByText('À faire', { exact: true }).count(), 0); await p.screenshot({ path: 'captures/matrice.png', fullPage: true });
    await va(p, 'r/analyses/an-3'); await b(p, 'Corriger').click(); await p.getByLabel('Résultat (nombre)').fill('1,2'); assert(await signer.isDisabled()); await p.getByLabel('Non', { exact: true }).check(); await p.getByLabel('Pourquoi cette correction ?').fill('Erreur de lecture'); await signer.click(); await voir(p, 'Versions précédentes');
    await b(p, 'Voir').click(); await p.locator('dialog').getByText('0,4', { exact: true }).waitFor(); await b(p, 'Fermer').click(); await b(p, 'Ouvrir un problème').click(); await voir(p, 'Analyse non conforme : Acidité, lot LIN-077'); await va(p, 'r/fraude'); await p.screenshot({ path: 'captures/fraude.png', fullPage: true });
  },
  async revue(p) {
    await va(p, 'direction/revue'); await b(p, 'Préparer une revue').click(); const signer = b(p, 'Signer et figer'); await signer.waitFor(); assert(await signer.isDisabled()); await p.getByLabel('Claire Morel').check(); await p.getByLabel('Karim Benali').check();
    const av = p.locator('textarea[aria-label^="Avis"]'); assert.equal(await av.count(), 12); for (let i = 0; i < 12; i++) await av.nth(i).fill('Examiné, satisfaisant.'); await p.getByLabel('Décision', { exact: true }).fill('Importer les livraisons'); await b(p, 'Ajouter').click(); await p.getByLabel('Conclusion').fill('Le système fonctionne.'); assert(await signer.isDisabled(), 'seule la direction signe'); await suis(p, 'Claire Morel'); await signer.click(); await voir(p, 'Signée par Claire Morel'); assert.equal(await p.locator('main textarea').count(), 0); await p.screenshot({ path: 'captures/revue.png', fullPage: true });
    await va(p, 'qualite/actions'); await voir(p, 'Importer les livraisons'); await va(p, 'consultant'); assert.equal(await p.locator('main tbody tr').count(), 101); await p.screenshot({ path: 'captures/consultant.png', fullPage: true });
  },
  async audits(p) {
    await va(p, 'audits'); await p.locator('h1').waitFor(); await p.screenshot({ path: 'captures/audits.png', fullPage: true }); const fin = b(p, 'Terminer l’audit'); await fin.click(); await voir(p, /Il reste à : finir/);
    assert(await p.getByLabel('Auditeur, étape 1', { exact: true }).locator('option', { hasText: 'Sofia Lopez' }).isDisabled(), 'pas son propre travail');
    await p.locator('details.etape').evaluateAll((l) => l.forEach((x) => { x.open = true; })); const e = p.locator('details.etape'); const n = await e.count(); assert.equal(n, 11);
    for (let i = 0; i < n; i++) { const x = e.nth(i); const pr = x.getByRole('button', { name: 'Proposer' }); if (await pr.count()) await pr.click(); const r = x.getByLabel('Conforme', { exact: true }); const m = await r.count(); for (let k = 0; k < m; k++) await r.nth(k).check(); await x.locator('textarea').fill('Dossiers vus avec le responsable'); }
    const lot = e.nth(3); await lot.getByText(/Clients : /).first().waitFor(); await lot.getByLabel('Écart', { exact: true }).first().check(); await lot.getByPlaceholder('Quel est l’écart ?').fill('Étiquette de palette sans lot');
    const cr = e.nth(5); await cr.getByText('Aucun exercice de retrait terminé dans l’année', { exact: true }).waitFor(); await cr.getByText(/Il reste à : faire le test/).waitFor(); await cr.getByLabel('Écart', { exact: true }).last().check(); await cr.getByPlaceholder('Quel est l’écart ?').fill('Exercice pas encore fait');
    await p.getByLabel('Conclusion').fill('Bien'); await p.getByLabel('Claire Morel', { exact: true }).check(); await p.screenshot({ path: 'captures/audit-rempli.png', fullPage: true }); await fin.click(); await voir(p, /Ce document ne change plus/); assert(await e.nth(0).locator('textarea').isDisabled());
    const l = lot.getByRole('link', { name: /^Suivi/ }); await l.click(); await voir(p, 'Étiquette de palette sans lot'); await va(p, 'audits'); await b(p, 'Préparer le prochain').click(); await voir(p, /Prévu le/);
    await va(p, 'reglages/audits/lot'); await p.getByLabel('Point 1', { exact: true }).fill('Tout est retrouvé en aval.'); await b(p, 'Ajouter un point').click(); await p.getByLabel('Point 5', { exact: true }).fill('Mon point à moi.'); await va(p, 'audits'); await p.locator('details.etape').nth(3).locator('summary').click(); await voir(p, 'Mon point à moi.'); await voir(p, 'Tout est retrouvé en aval.');
    await p.locator('details.etape').nth(3).getByRole('button', { name: 'Proposer' }).click(); await p.getByRole('button', { name: 'Enregistrer ce test' }).first().click(); await voir(p, /Tests de traçabilité/);
    await va(p, 'consultant'); await voir(p, /vérifie les 101 points sur 101/); await va(p, 'crise'); await voir(p, 'Permanence'); await p.screenshot({ path: 'captures/crise.png', fullPage: true });
  },
});
Object.assign(scenarios, {
  async neuf(p) {
    p.on('dialog', (d) => void d.accept()); await va(p, 'reglages/donnees'); await b(p, 'Préparer un système vide').click();
    await p.getByLabel('Nom de l’entreprise').fill('Savons Durand'); await p.getByLabel('Adresse').fill('Lille'); await p.getByLabel(/Que vendez-vous/).fill('Nous vendons des savons.'); await p.getByLabel(/Qui stocke/).fill('Un prestataire.'); for (const [r, n] of [['Direction', 'Ana'], ['Qualité', 'Bob'], ['Achats', 'Ana'], ['Logistique', 'Bob']]) await p.getByLabel(r, { exact: true }).fill(n);
    await b(p, 'Créer le système').click(); await p.locator('.marque', { hasText: 'Savons Durand' }).waitFor();
    for (const r of await p.locator('.menu nav a').evaluateAll((l) => l.map((x) => x.getAttribute('href').slice(2)))) { await va(p, r); await p.locator('h1').waitFor(); assert(!/Albérac|Karim|Lorval/.test(await p.locator('body').innerText()), 'exemple visible : ' + r); for (const o of await p.locator('.onglets a').evaluateAll((l) => l.map((x) => x.getAttribute('href').slice(2)))) { await va(p, o); await p.locator('h1').waitFor(); } }
    const f = (n, v) => p.locator('dialog').getByLabel(n, { exact: true }).fill(v); const ch = (n, v) => p.locator('dialog').getByRole('combobox', { name: n, exact: true }).selectOption(v); const ok = async () => { await b(p, 'Enregistrer').click(); await p.waitForFunction(() => !document.querySelector('dialog')); };
    await va(p, 'produits'); await b(p, 'Nouveau produit').click(); await f('Nom', 'Savon doux'); await p.locator('dialog select').first().selectOption('Sous notre responsabilité'); for (const [a, v] of [['Marque', 'Durand'], ['Origine', 'France'], ['Famille', 'Savons'], ['Durée de vie, ou « sans »', 'sans']]) await f(a, v); await ok(); await voir(p, 'Durand · France');
    await b(p, 'Écrire la spécification').click(); await p.getByLabel('Demande 1', { exact: true }).fill('Huile et soude'); await p.getByLabel('Accepté 1', { exact: true }).fill('Huile et soude'); await ok(); await voir(p, 'Huile et soude');
    await va(p, 'clients'); await b(p, 'Nouveau client').click(); await f('Nom', 'Magasin Vert'); await ok(); await voir(p, 'Ce que ce client demande');
    await va(p, 'fournisseurs'); await b(p, 'Nouveau fournisseur').click(); await f('Nom', 'Usine Bleue'); await ch('Activité', 'Fabricant'); await f('Pays', 'France'); await p.locator('dialog textarea').fill('Inconnu'); await b(p, 'Enregistrer').click(); await voir(p, /Produit inconnu/); await p.locator('dialog textarea').fill('savon doux'); await ok();
    await b(p, 'Classer la pièce').first().click(); await p.getByLabel('Fichier de la pièce').setInputFiles(piece); await b(p, 'Classer').click(); await b(p, 'Elle est correcte').click(); await voir(p, 'bulletin.pdf'); await b(p, 'Ajouter un certificat').click(); await p.locator('dialog input[type=file]').setInputFiles(piece); await p.locator('dialog input[type=checkbox]').check(); await p.locator('dialog').getByLabel('Valable jusqu’au').fill('2030-01-01'); await ok(); await b(p, 'Changer la décision').click(); await p.locator('dialog select').selectOption('approuve'); await p.locator('dialog textarea').fill('Dossier vu'); await p.getByRole('button', { name: /Signer/ }).click(); await p.getByRole('cell', { name: 'Oui', exact: true }).waitFor();
    await va(p, 'fournisseurs'); await b(p, 'Nouveau fournisseur').click(); await f('Nom', 'Camions Gris'); await ch('Activité', 'Transporteur'); await f('Pays', 'France'); await ok();
    await va(p, 'affaires'); await b(p, 'Nouvelle affaire').click(); await f('Que se passe-t-il ?', 'Premier achat'); await ch('Client', { label: 'Magasin Vert' }); await ch('Produit', { label: 'Savon doux' }); await ch('Fournisseur', { label: 'Usine Bleue' }); await p.locator('dialog textarea').fill('Test'); await ok(); await b(p, 'Ajouter un point').click(); await f('Point', 'Parfum'); await f('Demande du client', 'Sans'); await ok(); await voir(p, 'Pas encore transmis');
    await va(p, 'lots'); await b(p, 'Nouveau lot').click(); await f('Numéro de lot', 'S1'); await ch('Produit', { label: 'Savon doux' }); await ch('Fournisseur', { label: 'Usine Bleue' }); await f('Quantité achetée', '100'); await ok();
    await va(p, 'affaires'); await b(p, 'Nouvelle livraison').click(); await ch('Lot', 'S1'); await ch('Client', { label: 'Magasin Vert' }); await f('Quantité', '60'); await ch('Transporteur', { label: 'Camions Gris' }); await b(p, 'Enregistrer').click(); await voir(p, /n’est pas approuvé/); await p.getByLabel(/^Livrer malgré/).fill('Essai avant approbation'); await ok(); await voir(p, 'Pièces de la livraison'); await voir(p, /Exception écrite/); await va(p, 'retrait/S1'); await voir(p, '100 %');
    await enregistre(p); await p.reload(); await voir(p, '100 %'); await va(p, 'consultant'); await p.locator('h1').waitFor(); await p.screenshot({ path: 'captures/neuf.png', fullPage: true });
  },
  async adapter(p) {
    p.on('dialog', (d) => void d.accept()); await va(p, 'reglages/formulaires'); await p.getByLabel('Nom du registre').fill('Contrôle à réception'); await b(p, 'Créer').click(); await b(p, 'Ajouter un champ').click(); await p.getByLabel('Nom du champ 3').fill('Température'); await p.getByLabel('Type du champ 3').selectOption('nombre'); await p.getByLabel('Maximum de Température').fill('4'); await p.getByLabel('Maximum de Température').blur(); await p.screenshot({ path: 'captures/formulaire.png', fullPage: true });
    await p.getByRole('link', { name: 'Essayer' }).click(); await p.getByLabel('Sujet', { exact: true }).fill('Lot 7'); await p.getByLabel(/^Température/).fill('6'); await p.getByRole('button', { name: /Signer/ }).click(); await voir(p, 'Hors limite : Température'); await p.getByRole('link', { name: 'Contrôle à réception' }).first().waitFor(); const fiche = p.url();
    await va(p, 'controles'); await va(p, 'reglages/formulaires'); await p.getByRole('link', { name: 'Contrôle à réception' }).click(); await p.getByLabel('Nom du champ 3').fill('Degrés'); await enregistre(p); await p.goto(fiche); await voir(p, 'Température'); assert.equal(await p.locator('dt', { hasText: 'Degrés' }).count(), 0, 'fiche signée figée');
    await va(p, 'r/analyses/nouveau'); await p.getByLabel('Bulletin', { exact: true }).setInputFiles(piece); await p.getByRole('button', { name: 'bulletin.pdf' }).waitFor(); await p.getByLabel('Analyse', { exact: true }).fill('Essai fichier'); await b(p, 'Garder sans signer').click(); await p.locator('main dd').getByRole('button', { name: 'bulletin.pdf' }).waitFor(); const a = p.url(); await enregistre(p);
    await va(p, 'reglages/donnees'); const tel = p.waitForEvent('download'); await b(p, 'Télécharger une sauvegarde').click(); const zip = await (await tel).path(); await voir(p, 'Sauvegarde téléchargée.'); await b(p, 'Revenir à l’exemple').click(); await va(p, 'reglages/formulaires'); await p.locator('h1').waitFor(); await p.getByText('Contrôle à réception').waitFor({ state: 'detached' });
    await va(p, 'reglages/donnees'); await p.getByLabel('Fichier de sauvegarde').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('abîmé') }); await voir(p, 'Ce fichier n’est pas une sauvegarde lisible.'); const { readFileSync } = await import('node:fs'); await p.getByLabel('Fichier de sauvegarde').setInputFiles({ name: 's.zip', mimeType: 'application/zip', buffer: readFileSync(zip) }); await voir(p, 'Sauvegarde restaurée.'); await p.goto(a); const pop = p.waitForEvent('popup'); await p.locator('main dd').getByRole('button', { name: 'bulletin.pdf' }).click(); await pop;
    await va(p, 'reglages/journal'); await voir(p, 'modification'); await p.screenshot({ path: 'captures/journal.png' }); await va(p, 'equipe'); await b(p, 'Départ').last().click(); await p.locator('dialog select').selectOption('Sofia Lopez'); await b(p, 'Enregistrer').click(); await p.waitForFunction(() => !document.querySelector('dialog')); await voir(p, 'et Logistique'); await va(p, ''); await voir(p, /Mettre à jour les noms/);
    const deux = await p.context().newPage(); await deux.goto(base + '#/clients'); await deux.locator('h1').waitFor(); await va(p, 'clients/tadier'); await b(p, 'Modifier').click(); await p.locator('dialog').getByLabel('Nom', { exact: true }).fill('Tadier et Fils'); await b(p, 'Enregistrer').click(); await deux.getByText('Tadier et Fils').waitFor({ timeout: 5000 }); await deux.close();
  },
});
Object.assign(scenarios, {
  async collecte(p) {
    p.on('dialog', (d) => void d.accept()); await va(p, 'fournisseurs'); await p.locator('h1').waitFor(); await p.waitForTimeout(300); await p.screenshot({ path: 'captures/fournisseurs.png', fullPage: true }); await va(p, 'fournisseurs/pieces'); await voir(p, 'Toutes les pièces'); await p.screenshot({ path: 'captures/pieces.png', fullPage: true }); await va(p, 'fournisseurs/certificats'); await p.locator('h1').waitFor(); await p.screenshot({ path: 'captures/certificats.png', fullPage: true });
    await va(p, 'fournisseurs/lindaro'); await p.locator('h1').waitFor(); await p.screenshot({ path: 'captures/lindaro.png', fullPage: true });
    await p.getByRole('button', { name: 'Préparer la demande' }).click(); const m = p.locator('dialog textarea.message'); assert(/^- /m.test(await m.inputValue()), 'liste demandée'); await p.getByLabel('Langue').selectOption('en'); assert((await m.inputValue()).startsWith('Hello')); await p.screenshot({ path: 'captures/demande.png' }); await b(p, 'Fermer').click();
    await b(p, 'Classer la pièce').first().click(); const titre = await p.locator('dialog h2').innerText(); await p.getByLabel('Fichier de la pièce').setInputFiles(piece); await b(p, 'Classer').click(); await p.getByLabel(/^Remarque/).fill('Page 2 absente'); await b(p, 'À corriger').click(); await voir(p, 'Page 2 absente'); await p.getByRole('button', { name: titre, exact: true }).click(); await p.getByLabel('Fichier de la pièce').setInputFiles({ ...piece, name: 'v2.pdf' }); await b(p, 'Classer').click(); await b(p, 'Elle est correcte').click(); await p.waitForFunction(() => !document.querySelector('dialog')); await p.getByRole('row', { name: new RegExp('v2.pdf') }).waitFor();
    await va(p, 'r/evaluations/nouveau/fournisseur=valmora'); await b(p, 'Reprendre ces notes').click(); await p.screenshot({ path: 'captures/evaluation.png', fullPage: true }); await va(p, 'r/evaluations'); await voir(p, 'Dernière note de chaque fournisseur'); await p.screenshot({ path: 'captures/evaluations.png', fullPage: true });
    await va(p, 'reglages/fournisseurs'); await b(p, 'Nouvelle pièce').click(); await p.locator('dialog').getByLabel('Nom', { exact: true }).fill('Preuve de recyclage'); await p.getByLabel('Pourquoi on la demande').fill('Engagement client'); await b(p, 'Enregistrer').click(); await p.screenshot({ path: 'captures/regles.png', fullPage: true }); await va(p, 'fournisseurs/lindaro'); await voir(p, 'Preuve de recyclage');
  },
  async risques(p) {
    p.on('dialog', (d) => void d.accept('Allergènes étudiés')); await va(p, 'systeme/synthese'); await p.locator('h1').waitFor(); await p.screenshot({ path: 'captures/synthese.png', fullPage: true }); await va(p, 'systeme/risques'); await b(p, 'Après mesure').click(); await p.screenshot({ path: 'captures/etude.png', fullPage: true });
    await p.locator('label.btn', { hasText: 'Joindre une étude' }).locator('input').setInputFiles(piece); await voir(p, 'Allergènes étudiés'); await voir(p, 'Étude pas encore validée.'); await b(p, 'Valider l’étude').click(); await voir(p, /^Validée le/);
    await p.evaluate(() => { window.print = () => {}; }); const cadre = p.waitForEvent('frameattached'); await p.locator('.actions').getByRole('button', { name: 'PDF' }).first().click(); await cadre; const q = await p.context().newPage(); await q.setContent(await p.locator('iframe[title=Impression]').getAttribute('srcdoc')); await q.setViewportSize({ width: 794, height: 1100 }); await q.screenshot({ path: 'captures/etude-pdf.png', fullPage: true }); await q.close();
    await va(p, 'reglages/risques'); await b(p, 'Nouveau danger').click(); await p.locator('dialog').getByLabel('Danger', { exact: true }).fill('Danger à moi'); await b(p, 'Enregistrer').click(); await voir(p, 'Danger à moi');
    await va(p, 'documents'); await b(p, 'Nouveau document').click(); await p.getByLabel('Titre').fill('Guide du syndicat'); await p.getByLabel('Sujet').fill('Lois'); await p.getByLabel('Genre').last().selectOption('Document externe'); await p.getByLabel('Fichier du document').setInputFiles(piece); await p.getByLabel('Ce qu’il faut en retenir').fill('Température 4 °C'); await b(p, 'Créer le brouillon').click(); await voir(p, /EXT-01/); await b(p, 'Envoyer en relecture').click(); await suis(p, 'Claire Morel'); await b(p, 'Approuver').click(); await b(p, 'Approuver et mettre en vigueur').click(); await voir(p, 'Le document complet est ce fichier');
  },
  async lot(p) {
    p.on('dialog', (d) => void d.accept()); await va(p, 'lots'); await p.getByRole('link', { name: 'VAL-2291' }).first().click(); await voir(p, 'Son chemin'); await p.screenshot({ path: 'captures/lot.png', fullPage: true }); await p.getByRole('link', { name: 'Faire le test de traçabilité' }).click(); await b(p, 'Reprendre ce calcul').click(); await p.getByText('99').first().waitFor();
    await va(p, 'livraisons/L-1191'); await b(p, 'Sans objet').first().click(); await voir(p, 'Transport'); await p.screenshot({ path: 'captures/livraison.png', fullPage: true });
    for (const r of ['analyses', 'plan', 'fraude', 'objectifs']) { await va(p, `r/${r}`); await p.locator('h1').waitFor(); await p.waitForTimeout(200); await p.screenshot({ path: `captures/r-${r}.png`, fullPage: true }); } await va(p, 'avancement'); await voir(p, 'Par partie'); await p.screenshot({ path: 'captures/avancement.png', fullPage: true }); await va(p, 'qualite/bilan'); await p.locator('h1').waitFor(); await p.screenshot({ path: 'captures/bilan.png', fullPage: true });
  },
});
const seul = process.argv[2];
// Cinq à la fois : au-delà, le poste ralentit et les délais ne veulent plus rien dire.
const res = []; const file = Object.entries(scenarios).filter(([n]) => !seul || n === seul); const un = async ([nom, f]) => {
  const c = await nav.newContext({ viewport: { width: 1366, height: 820 } }); const p = await c.newPage(); p.setDefaultTimeout(8000); const err = [];
  p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); }); p.on('request', (r) => { if (/^https?:/.test(r.url())) err.push('réseau : ' + r.url()); });
  try { await f(p); assert.deepEqual(err, []); return [nom, 'OK']; } catch (e) { await p.screenshot({ path: `captures/echec-${nom}.png` }).catch(() => {}); return [nom, 'ÉCHEC ' + String(e.message).slice(0, 700) + ' ' + err.join('|').slice(0, 300)]; } finally { await c.close(); }
};
await Promise.all(Array.from({ length: 5 }, async () => { while (file.length) res.push(await un(file.shift())); }));
await nav.close(); res.forEach((r) => console.log(...r)); process.exit(res.every((r) => r[1] === 'OK') ? 0 : 1);
