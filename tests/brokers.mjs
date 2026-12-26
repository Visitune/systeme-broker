// Walkthrough : cinq brokers fictifs, chacun parti d'un système vide, à l'écran, du premier jour à l'audit.
// Chaque attente est notée sans arrêter le parcours : le bilan montre tout ce qui bloque.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('captures/brokers', { recursive: true });
const base = pathToFileURL('dist/index.html').href; const nav = await chromium.launch({ channel: 'msedge' });
const fic = (name = 'preuve.pdf') => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 essai') });
const jour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const FUTUR = /prochain|à revoir|à refaire|jusqu|à garder|à vérifier|^au$|échéance|valable/i;

function outils(p, nom, bilan) {
  const va = async (r) => { if (p.url() === 'about:blank') await p.goto(base); await p.evaluate((h) => new Promise((ok) => { location.hash = h; requestAnimationFrame(() => requestAnimationFrame(ok)); }), `#/${r}`); await p.locator('h1').first().waitFor(); };
  const b = (n) => p.getByRole('button', { name: n, exact: true });
  const ferme = () => p.waitForFunction(() => !document.querySelector('dialog'), null, { timeout: 2500 });
  /** Remplit les champs : ceux de `v` par leur libellé, puis tout ce qui est obligatoire et encore vide. */
  const remplir = async (zone, v = {}) => {
    const l = zone.locator('.champ, fieldset.choix'); const n = await l.count(); const vus = new Set();
    for (let i = 0; i < n; i++) {
      const c = l.nth(i); const t = (await c.locator('span, legend').first().innerText()).trim(); const cle = Object.keys(v).find((k) => t.startsWith(k)); if (cle) vus.add(cle); if (!cle && /facultatif/.test(t)) continue;
      const val = cle ? v[cle] : undefined; const s = c.locator('select'), f = c.locator('input[type=file]'), r = c.locator('input[type=radio]'), k = c.locator('input[type=checkbox]');
      if (await r.count()) { await c.getByLabel(val ?? (await c.getByLabel('Oui', { exact: true }).count() ? 'Oui' : '3'), { exact: true }).check(); continue; }
      if (await k.count()) { for (let j = 0; j < await k.count(); j++) await k.nth(j).check(); continue; }
      if (await f.count()) { await f.setInputFiles(fic()); await c.getByText('Gardé').waitFor(); continue; }
      if (await s.count()) { if (val) await s.selectOption(await s.locator('option', { hasText: val }).first().getAttribute('value')); else if (!await s.inputValue()) await s.selectOption({ index: 1 }); continue; }
      const x = c.locator('input, textarea').first(); if (val === undefined && await x.inputValue()) continue;
      await x.fill(String(val ?? (await x.getAttribute('type') === 'date' ? jour(FUTUR.test(t) ? 300 : 0) : await x.getAttribute('inputmode') === 'decimal' ? '1' : 'Vu et vérifié avec les dossiers')));
    }
    const oublies = Object.keys(v).filter((k) => !vus.has(k)); if (oublies.length) throw new Error(`champ absent : ${oublies.join(', ')}`);
  };
  const o = {
    p, va, b, remplir, ferme, nom,
    texte: () => p.locator('main').innerText(),
    voir: (t) => p.getByText(t).first().waitFor({ timeout: 2500 }),
    suis: (n) => p.getByLabel('Je suis').selectOption(n),
    /** Étape du parcours : une erreur est notée, puis on continue. */
    essai: async (quoi, f) => { try { const r = await f(); if (r === false) throw new Error('attente non tenue'); bilan.push([nom, 'OK', quoi]); return true; } catch (e) { bilan.push([nom, 'ÉCHEC', quoi, String(e.message).split('\n')[0].slice(0, 170)]); if (await p.locator('dialog').count()) await p.reload(); return false; } },
    fenetre: async (bouton, v, fin = 'Enregistrer') => { await (typeof bouton === 'string' ? b(bouton).first() : bouton).click(); await remplir(p.locator('dialog'), v); await p.locator('dialog').getByRole('button', { name: fin }).first().click(); const m = await p.locator('dialog [role=alert]').allInnerTexts(); if (m.length) throw new Error(m.join(' ')); await ferme(); },
    /** La même fenêtre doit refuser d'enregistrer. */
    refuse: async (bouton, v, motif) => { await (typeof bouton === 'string' ? b(bouton).first() : bouton).click(); await remplir(p.locator('dialog'), v); await p.locator('dialog').getByRole('button', { name: 'Enregistrer' }).first().click(); await p.waitForTimeout(80); const ouvert = await p.locator('dialog').count(); const m = ouvert ? (await p.locator('dialog [role=alert]').allInnerTexts()).join(' ') : ''; if (ouvert) await p.locator('dialog').getByRole('button', { name: 'Fermer' }).click(); if (!ouvert) throw new Error('accepté alors que ce devait être refusé'); if (!motif.test(m)) throw new Error(`raison donnée : ${m}`); },
    fiche: async (reg, v = {}, signer = true) => { await va(`r/${reg}/nouveau`); await p.locator('main form').waitFor(); await remplir(p.locator('main form'), v); if (!signer) { await b('Garder sans signer').click(); return p.url().split('/').at(-1); } const s = p.getByRole('button', { name: /^Signer/ }); if (await s.isDisabled()) throw new Error((await p.locator('.bandeau.conditions').allInnerTexts()).join(' ').replace(/\s+/g, ' ')); await s.click(); await o.voir(/^Signée par/); return p.url().split('/').at(-1); },
  };
  return o;
}

async function creer(o, { societe, activite, stockage, equipe }) {
  await o.va('reglages/donnees'); await o.b('Préparer un système vide').click(); await o.p.getByLabel('Nom de l’entreprise').fill(societe); await o.p.getByLabel('Adresse').fill('1 rue du Port, Lille'); await o.p.getByLabel(/Que vendez-vous/).fill(activite); await o.p.getByLabel(/Qui stocke/).fill(stockage);
  for (const [r, n] of Object.entries(equipe)) await o.p.getByLabel(r, { exact: true }).fill(n); await o.b('Créer le système').click(); await o.p.locator('.marque', { hasText: societe }).waitFor();
}
const PAR = (e) => [...new Set(Object.values(e))];
async function documents(o, equipe) {
  const [x, y] = [equipe['Qualité'], PAR(equipe).find((n) => n !== equipe['Qualité'])];
  await o.va('documents'); const l = [...new Set(await o.p.locator('main a[href*="#/documents/"]').evaluateAll((a) => a.map((z) => z.getAttribute('href').slice(2))))];
  await o.suis(x); for (const d of l) { await o.va(d); await o.b('Envoyer en relecture').click(); }
  await o.suis(y); for (const d of l) { await o.va(d); await o.b('Approuver').click(); await o.b('Approuver et mettre en vigueur').click(); await o.ferme(); }
  for (const n of PAR(equipe)) { await o.suis(n); for (const d of l) { await o.va(d); if (await o.b('J’ai lu').count()) await o.b('J’ai lu').click(); } }
  await o.suis(x); return l.length;
}
async function equiper(o, equipe) {
  for (const n of PAR(equipe)) await o.fiche('postes', { Personne: n });
  await o.va('r/formations/nouveau'); const progs = await o.p.locator('main form select').first().locator('option').allInnerTexts();
  await o.va('r/programmes'); const ps = await o.p.locator('main tbody a').evaluateAll((a) => a.map((x) => x.getAttribute('href').slice(2))); for (const u of ps) { await o.va(u); if (await o.b('Modifier').count()) { await o.b('Modifier').click(); await o.remplir(o.p.locator('main form')); await o.p.getByRole('button', { name: /^Signer/ }).click(); await o.voir(/^Signée par/); } }
  for (const t of progs.slice(1)) await o.fiche('formations', { Formation: t, Résultat: 'Acquis' });
  for (const n of PAR(equipe)) await o.fiche('equipe-risques', { Personne: n });
  await o.fiche('permanences', { Du: jour(0), Au: jour(200) }); for (const t of ['Autorité', 'Conseil juridique', 'Assurance', 'Organisme certificateur']) await o.fiche('contacts', { Nom: t + ' essai', Type: t });
}
const client = async (o, nom, plus = {}) => { await o.va('clients'); await o.fenetre('Nouveau client', { Nom: nom, 'Numéro d’urgence': '06 00 00 00 01', ...plus }); await o.fiche('contrats', { Objet: `Contrat ${nom}`, Client: nom }); };
async function produit(o, nom, v, spec) {
  await o.va('produits'); await o.fenetre('Nouveau produit', { Nom: nom, ...v });
  await o.b('Écrire la spécification').click(); const lignes = Object.entries(spec); for (let i = 0; i < lignes.length; i++) { await o.p.getByLabel(`Point ${i + 1}`, { exact: true }).fill(lignes[i][0]); await o.p.getByLabel(`Demande ${i + 1}`, { exact: true }).fill(lignes[i][1]); await o.p.getByLabel(`Accepté ${i + 1}`, { exact: true }).fill(lignes[i][1]); }
  await o.b('Enregistrer').click(); await o.ferme();
}
async function pieces(o) { const l = o.p.getByRole('button', { name: 'Classer la pièce', exact: true }); while (await l.count()) { const n = await l.count(); await l.first().click(); await o.p.getByLabel('Fichier de la pièce').setInputFiles(fic()); await o.b('Classer').click(); await o.b('Elle est correcte').click(); if (await o.p.locator('dialog').count()) { const f = o.p.locator('dialog').getByRole('button', { name: 'Fermer' }); if (await f.count()) await f.click(); } await o.ferme(); if (await l.count() >= n) throw new Error('une pièce classée reste demandée'); } }
async function fournisseur(o, nom, type, pays, produits = [], cert = true, plus = {}) {
  await o.va('fournisseurs'); await o.fenetre('Nouveau fournisseur', { Nom: nom, Activité: type, Pays: pays, 'Produits fournis': produits.join('\n'), 'Numéro d’urgence': '06 00 00 00 02', ...plus }); const url = o.p.url().split('#/')[1];
  await o.b('Évaluer').click(); for (const x of await o.p.locator('dialog .lignes-form input').all()) if (!await x.inputValue()) await x.fill('Contrôles prévus au plan'); await o.p.locator('dialog').getByRole('button', { name: /^Enregistrer/ }).click(); await o.ferme();
  if (cert) { await o.b('Ajouter un certificat').click(); for (const c of await o.p.locator('dialog fieldset input[type=checkbox]').all()) await c.check(); await o.p.locator('dialog input[type=file]').setInputFiles(fic('certificat.pdf')); await o.p.getByLabel('Où l’avez-vous vérifié').fill('Base publique'); await o.b('Vérifié').click(); await o.b('Enregistrer').click(); await o.ferme(); }
  await pieces(o); await decider(o, 'approuve'); if (type !== 'Laboratoire') { await o.fiche('malveillance', { Fournisseur: nom, 'Notre avis': 'Suffisant' }); await o.fiche('contrats', { Objet: `Contrat ${nom}`, 'Fournisseur ou prestataire': nom, ...(type === 'Transporteur' ? { 'Transport ou stockage': 'Oui' } : {}) }); } await o.fiche('evaluations', { Fournisseur: nom, Décision: 'Garder' }); return url;
}
async function decider(o, d) { await o.b('Changer la décision').click(); await o.p.locator('dialog select').selectOption(d); await o.p.locator('dialog textarea').fill('Dossier étudié'); await o.p.locator('dialog').getByRole('button', { name: /Signer/ }).click(); await o.ferme(); }
async function etudier(o, nom, { aliment = true, zone, four } = {}) {
  await o.fiche('descriptions', { Produit: nom }); await o.fiche('emballages', { Produit: nom, 'Emballage et matériau': `Emballage ${nom}` }); await o.fiche('etiquettes', { Produit: nom, 'Raison du contrôle': 'Nouveau produit' });
  if (aliment) await o.fiche('fraude', { 'Produit, ingrédient': nom, 'Produit concerné': nom, Fournisseur: four }); await o.fiche('origines', { 'Pays et région': zone, Produits: nom });
}
const cadre = async (o) => { await o.p.locator('.bloc, section').filter({ hasText: 'Ce que l’étude couvre' }).getByRole('button', { name: 'Modifier' }).first().click(); for (const t of await o.p.locator('dialog textarea').all()) await t.fill('Étudié avec l’équipe'); await o.p.locator('dialog').getByRole('button', { name: 'Enregistrer' }).click(); await o.ferme(); };
async function dangers(o, familles) {
  for (const f of familles) { await o.va('systeme/risques'); await o.b('Ajouter un danger').first().click(); await o.p.getByLabel('Partir de la bibliothèque').selectOption({ index: 1 }); const d = o.p.locator('dialog'); const x = d.getByLabel(/^Famille/); if (await x.count()) await x.first().evaluate((e) => e.tagName) === 'SELECT' ? await x.first().selectOption({ label: f }) : await x.first().fill(f); await d.getByLabel('Trouble léger, Presque jamais', { exact: true }).click(); for (const c of await d.locator('input[required], textarea[required], input[type=text]:not([list])').all()) if (!await c.inputValue()) await c.fill('Vu'); await o.b('Enregistrer').click(); await o.ferme(); }
  await cadre(o); await o.b('Valider l’étude').click(); await o.voir(/^Validée le/);
}
const plan = (o, nom, parametre, v = {}) => o.fiche('plan', { Produit: nom, Contrôle: parametre, Rythme: 'Chaque lot', ...v });
const lot = async (o, num, prod, four, q) => { await o.va('lots'); await o.b('Nouveau lot').click(); const d = o.p.locator('dialog'); const vieux = await d.getByLabel('Quantité en stock').count(); await o.p.locator('dialog').getByRole('button', { name: 'Fermer' }).click(); await o.fenetre('Nouveau lot', { 'Numéro de lot': num, Produit: prod, Fournisseur: four, 'Quantité achetée': q, ...(vieux ? { 'Quantité en stock': q } : {}), 'Fabriqué le': jour(-5), 'Site et ligne': 'Ligne 1', 'Origine des matières': 'Zone contrôlée' }); };
const LIV = (l, c, q, t, plus = {}) => ({ Lot: l, Client: c, Quantité: q, Transporteur: t, ...plus });
const livrer = async (o, ...a) => { await o.va('affaires'); await o.fenetre('Nouvelle livraison', LIV(...a)); return o.p.url().split('/').at(-1); };
const nonLivrable = async (o, motif, ...a) => { await o.va('affaires'); await o.refuse('Nouvelle livraison', LIV(...a), motif); };
const analyse = (o, l, param, valeur, limite, conforme = 'Oui', plus = {}) => o.fiche('analyses', { Lot: l, Analyse: param, Résultat: valeur, 'Limite (nombre)': limite, Conforme: conforme, ...plus });
async function dossierLivraison(o, id) { await o.va(`livraisons/${id}`); for (let i = 0; i < 12; i++) { const f = o.p.locator('main .pieces input[type=file]'); if (!await f.count()) break; await f.first().setInputFiles(fic()); await o.p.waitForTimeout(60); } }
const demandeAnalyse = async (o, c, v) => { await o.va('clients'); await o.p.getByRole('link', { name: c }).first().click(); await o.voir('Ce que ce client demande'); await o.fenetre('Ajouter une analyse demandée', v); };
async function changement(o, titre, c, prod, four, point, valeur) {
  await o.va('affaires'); await o.fenetre('Nouvelle affaire', { 'Que se passe': titre, Client: c, Produit: prod, Fournisseur: four, Détail: 'Demande reçue par écrit' }); const url = o.p.url().split('#/')[1];
  for (const x of await o.p.locator('.cases input').all()) await x.check(); const ligne = o.p.getByRole('row', { name: new RegExp(point) }); await o.fenetre(ligne.getByRole('button', { name: 'Modifier' }), { 'Demande du client': valeur });
  await o.b('Préparer l’envoi au fournisseur').click(); await o.b('C’est envoyé').click(); await o.ferme(); return url;
}
async function reclamer(o, titre, c, livraison) { await o.va('qualite/nouveau'); await o.p.getByLabel('En une phrase').fill(titre); await o.p.getByRole('combobox', { name: 'Client', exact: true }).selectOption({ label: c }); await o.p.getByLabel(/Livraison concernée/).selectOption(livraison); await o.b('Enregistrer').click(); await o.voir('Les faits'); return o.p.url().split('#/')[1]; }
async function exercice(o, l, vrai = false) {
  await o.va(`retrait/${l}`); await o.p.getByLabel('Pourquoi ?').fill(vrai ? 'Corps étranger signalé' : 'Exercice annuel'); await o.b(vrai ? 'Lancer un vrai retrait' : 'Faire un exercice').click(); await o.voir('Étapes'); return o.p.url().split('#/')[1];
}
async function finirRetrait(o) {
  await o.voir('Étapes'); await o.p.locator('.etapes li').first().waitFor();  for (const x of await o.p.locator('.etapes input[type=checkbox]').all()) await x.check(); for (const x of await o.p.locator('input[aria-label^="Quantité retrouvée"]').all()) await x.fill(await x.getAttribute('max'));
  for (const [n, v] of [['Conclusion', 'Tous les clients joints'], ['Ce qu’il faut améliorer', 'Vérifier les numéros chaque trimestre']]) { const x = o.p.getByLabel(n, { exact: true }); if (await x.count()) await x.fill(v); } await o.b('Terminer et garder le compte rendu').click(); await o.p.waitForTimeout(100);
}
async function auditer(o, auditeurs) {
  await o.va('audits'); await o.p.locator('details.etape').evaluateAll((l) => l.forEach((x) => { x.open = true; })); const e = o.p.locator('details.etape'); const n = await e.count();
  for (let i = 0; i < n; i++) { const x = e.nth(i); const s = o.p.getByLabel(`Auditeur, étape ${i + 1}`, { exact: true }); if (!await s.inputValue()) { if (auditeurs === 'externe') await s.selectOption('externe'); else await s.selectOption(await s.locator('option:not([disabled])').nth(1).getAttribute('value')); } const pr = x.getByRole('button', { name: 'Proposer' }); if (await pr.count()) await pr.click(); const so = !await x.locator('.exemples > div').count() && await pr.count(); const r = x.getByLabel(so ? 'Sans objet' : 'Conforme', { exact: true }); const m = await r.count(); for (let k = 0; k < m; k++) await r.nth(k).check(); for (const t of await x.locator('input[placeholder], textarea').all()) if (await t.isVisible() && !await t.inputValue()) await t.fill('Dossiers vus avec le responsable'); }
  const ex = o.p.getByLabel(/^Nom de l’auditeur|auditeur extérieur/i); if (await ex.count()) await ex.first().fill('Cabinet extérieur');
  await o.p.locator('textarea[aria-label=Conclusion]').fill('Système en place'); for (const c of await o.p.locator('fieldset', { hasText: 'Résultat présenté' }).locator('input').all()) await c.check(); await o.b('Terminer l’audit').click(); await o.p.waitForTimeout(150); const m = await o.p.locator('main [role=alert]').allInnerTexts(); if (m.length) throw new Error(m.join(' ')); await o.voir(/Ce document ne change plus/);
}
async function revue(o, equipe) {
  await o.suis(equipe.Direction); await o.va('direction/revue'); await o.b('Préparer une revue').click(); const s = o.b('Signer et figer'); await s.waitFor(); for (const c of await o.p.locator('main fieldset input[type=checkbox]').all()) await c.check(); for (const t of await o.p.locator('textarea[aria-label^="Avis"]').all()) await t.fill('Examiné'); await o.p.getByLabel('Décision', { exact: true }).fill('Continuer le suivi'); await o.b('Ajouter').click(); await o.p.getByLabel('Conclusion').fill('Le système fonctionne.'); await s.click(); await o.voir(/^Signée par/); await o.suis(equipe['Qualité']);
}
/** Le consultant regarde ce qui manque encore. */
async function controle(o) { await o.va('consultant'); await o.p.waitForTimeout(100); await o.p.screenshot({ path: `captures/brokers/${o.nom}-controle.png`, fullPage: true }); const l = await o.p.locator('main tbody tr').evaluateAll((r) => r.map((x) => [x.cells[0].innerText.split('\n')[0], x.cells[3]?.querySelector('.pastille')?.textContent])); if (l.length !== 101 || !l.some(([, e]) => e === 'Preuve manquante')) throw new Error(`tableau mal lu : ${l.length} lignes, ${JSON.stringify(l.filter(([n]) => n === '2.2.2' || n === '1.1.1'))}`); const c = {}; for (const [n, e] of l) (c[e] ??= []).push(n); return c; }
async function direction(o) { await o.fiche('objectifs', { 'Bon résultat': 'Au moins la cible' }); await o.fiche('moyens', { Décision: 'Accordé' }); await o.fiche('infos'); await o.fiche('culture'); await o.fiche('veille', { Décision: 'Rien à changer' }); }

const E4 = { Direction: 'Ana Roy', Qualité: 'Bob Lenoir', Achats: 'Carla Petit', Logistique: 'Dan Moreau' }, E2 = { Direction: 'Ana Roy', Qualité: 'Bob Lenoir', Achats: 'Ana Roy', Logistique: 'Bob Lenoir' };
const COMPLET = { Situation: 'Sous notre responsabilité' };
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
