// Gestes communs aux simulations de brokers, faits à l'écran comme par une personne.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('captures/brokers', { recursive: true });
export const base = pathToFileURL('dist/index.html').href; export const nav = await chromium.launch({ channel: 'msedge' });
export const fic = (name = 'preuve.pdf') => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 essai') });
let decalage = 0;
/** Avance ou recule la date vue par l'application et par les saisies. */
export const allerAu = async (o, n) => { decalage = n; const d = new Date(); d.setDate(d.getDate() + n); d.setHours(10, 0, 0, 0); await o.p.clock.setFixedTime(d); };
export const jour = (n) => { const d = new Date(); d.setDate(d.getDate() + decalage + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const FUTUR = /prochain|à revoir|à refaire|jusqu|à garder|à vérifier|^au$|échéance|valable/i;

export function outils(p, nom, bilan) {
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

export async function creer(o, { societe, activite, stockage, equipe }) {
  await o.va('reglages/donnees'); await o.b('Préparer un système vide').click(); await o.p.getByLabel('Nom de l’entreprise').fill(societe); await o.p.getByLabel('Adresse').fill('1 rue du Port, Lille'); await o.p.getByLabel(/Que vendez-vous/).fill(activite); await o.p.getByLabel(/Qui stocke/).fill(stockage);
  for (const [r, n] of Object.entries(equipe)) await o.p.getByLabel(r, { exact: true }).fill(n); await o.b('Créer le système').click(); await o.p.locator('.marque', { hasText: societe }).waitFor();
}
export const PAR = (e) => [...new Set(Object.values(e))];
export async function documents(o, equipe) {
  const [x, y] = [equipe['Qualité'], PAR(equipe).find((n) => n !== equipe['Qualité'])];
  await o.va('documents'); const l = [...new Set(await o.p.locator('main a[href*="#/documents/"]').evaluateAll((a) => a.map((z) => z.getAttribute('href').slice(2))))];
  await o.suis(x); for (const d of l) { await o.va(d); await o.b('Envoyer en relecture').click(); }
  await o.suis(y); for (const d of l) { await o.va(d); await o.b('Approuver').click(); await o.b('Approuver et mettre en vigueur').click(); await o.ferme(); }
  for (const n of PAR(equipe)) { await o.suis(n); for (const d of l) { await o.va(d); if (await o.b('J’ai lu').count()) await o.b('J’ai lu').click(); } }
  await o.suis(x); return l.length;
}
export async function equiper(o, equipe) {
  for (const n of PAR(equipe)) await o.fiche('postes', { Personne: n });
  await o.va('r/formations/nouveau'); const progs = await o.p.locator('main form select').first().locator('option').allInnerTexts();
  await o.va('r/programmes'); const ps = await o.p.locator('main tbody a').evaluateAll((a) => a.map((x) => x.getAttribute('href').slice(2))); for (const u of ps) { await o.va(u); if (await o.b('Modifier').count()) { await o.b('Modifier').click(); await o.remplir(o.p.locator('main form')); await o.p.getByRole('button', { name: /^Signer/ }).click(); await o.voir(/^Signée par/); } }
  for (const t of progs.slice(1)) await o.fiche('formations', { Formation: t, Résultat: 'Acquis' });
  for (const n of PAR(equipe)) await o.fiche('equipe-risques', { Personne: n });
  await o.fiche('permanences', { Du: jour(0), Au: jour(200) }); for (const t of ['Autorité', 'Conseil juridique', 'Assurance', 'Organisme certificateur']) await o.fiche('contacts', { Nom: t + ' essai', Type: t });
}
export const client = async (o, nom, plus = {}) => { await o.va('clients'); await o.fenetre('Nouveau client', { Nom: nom, 'Numéro d’urgence': '06 00 00 00 01', ...plus }); await o.fiche('contrats', { Objet: `Contrat ${nom}`, Client: nom }); };
export async function produit(o, nom, v, spec) {
  await o.va('produits'); await o.fenetre('Nouveau produit', { Nom: nom, ...v });
  await o.b('Écrire la spécification').click(); const lignes = Object.entries(spec); for (let i = 0; i < lignes.length; i++) { await o.p.getByLabel(`Point ${i + 1}`, { exact: true }).fill(lignes[i][0]); await o.p.getByLabel(`Demande ${i + 1}`, { exact: true }).fill(lignes[i][1]); await o.p.getByLabel(`Accepté ${i + 1}`, { exact: true }).fill(lignes[i][1]); }
  for (let i = await o.p.getByLabel(/^Point \d+$/).count(); i > lignes.length; i--) await o.p.locator('dialog').getByRole('button', { name: 'Retirer', exact: true }).last().click();
  await o.b('Enregistrer').click(); await o.ferme();
}
export async function pieces(o) { const l = o.p.getByRole('button', { name: 'Classer la pièce', exact: true }); while (await l.count()) { const n = await l.count(); await l.first().click(); await o.p.getByLabel('Fichier de la pièce').setInputFiles(fic()); await o.b('Classer').click(); await o.b('Elle est correcte').click(); if (await o.p.locator('dialog').count()) { const f = o.p.locator('dialog').getByRole('button', { name: 'Fermer' }); if (await f.count()) await f.click(); } await o.ferme(); if (await l.count() >= n) throw new Error('une pièce classée reste demandée'); } }
export async function fournisseur(o, nom, type, pays, produits = [], cert = true, plus = {}) {
  await o.va('fournisseurs'); await o.fenetre('Nouveau fournisseur', { Nom: nom, Activité: type, Pays: pays, 'Produits fournis': produits.join('\n'), 'Numéro d’urgence': '06 00 00 00 02', ...plus }); const url = o.p.url().split('#/')[1];
  await o.b('Évaluer').click(); for (const x of await o.p.locator('dialog .lignes-form input').all()) if (!await x.inputValue()) await x.fill('Contrôles prévus au plan'); await o.p.locator('dialog').getByRole('button', { name: /^Enregistrer/ }).click(); await o.ferme();
  if (cert) { await o.b('Ajouter un certificat').click(); for (const c of await o.p.locator('dialog fieldset input[type=checkbox]').all()) await c.check(); await o.p.locator('dialog input[type=file]').setInputFiles(fic('certificat.pdf')); await o.p.getByLabel('Où l’avez-vous vérifié').fill('Base publique'); await o.b('Vérifié').click(); await o.b('Enregistrer').click(); await o.ferme(); }
  await pieces(o); await decider(o, 'approuve'); if (type !== 'Laboratoire') { await o.fiche('malveillance', { Fournisseur: nom, 'Notre avis': 'Suffisant' }); await o.fiche('contrats', { Objet: `Contrat ${nom}`, 'Fournisseur ou prestataire': nom, ...(type === 'Transporteur' ? { 'Transport ou stockage': 'Oui' } : {}) }); } await o.fiche('evaluations', { Fournisseur: nom, Décision: 'Garder' }); return url;
}
export async function decider(o, d) { await o.b('Changer la décision').click(); await o.p.locator('dialog select').selectOption(d); await o.p.locator('dialog textarea').fill('Dossier étudié'); await o.p.locator('dialog').getByRole('button', { name: /Signer/ }).click(); await o.ferme(); }
export async function etudier(o, nom, { aliment = true, zone, four } = {}) {
  await o.fiche('descriptions', { Produit: nom }); await o.fiche('emballages', { Produit: nom, 'Emballage et matériau': `Emballage ${nom}` }); await o.fiche('etiquettes', { Produit: nom, 'Raison du contrôle': 'Nouveau produit' });
  if (aliment) await o.fiche('fraude', { 'Produit, ingrédient': nom, 'Produit concerné': nom, Fournisseur: four }); await o.fiche('origines', { 'Pays et région': zone, Produits: nom });
}
export const cadre = async (o) => { await o.p.locator('.bloc, section').filter({ hasText: 'Ce que l’étude couvre' }).getByRole('button', { name: 'Modifier' }).first().click(); for (const t of await o.p.locator('dialog textarea').all()) await t.fill('Étudié avec l’équipe'); await o.p.locator('dialog').getByRole('button', { name: 'Enregistrer' }).click(); await o.ferme(); };
export async function dangers(o, familles) {
  for (const f of familles) { await o.va('systeme/risques'); await o.b('Ajouter un danger').first().click(); await o.p.getByLabel('Partir de la bibliothèque').selectOption({ index: 1 }); const d = o.p.locator('dialog'); const x = d.getByLabel(/^Famille/); if (await x.count()) await x.first().evaluate((e) => e.tagName) === 'SELECT' ? await x.first().selectOption({ label: f }) : await x.first().fill(f); await d.getByLabel('Trouble léger, Presque jamais', { exact: true }).click(); for (const c of await d.locator('input[required], textarea[required], input[type=text]:not([list])').all()) if (!await c.inputValue()) await c.fill('Vu'); await o.b('Enregistrer').click(); await o.ferme(); }
  await cadre(o); await o.b('Valider l’étude').click(); await o.voir(/^Validée le/);
}
export const plan = (o, nom, parametre, v = {}) => o.fiche('plan', { Produit: nom, Contrôle: parametre, Rythme: 'Chaque lot', ...v });
export const lot = async (o, num, prod, four, q) => { await o.va('lots'); await o.b('Nouveau lot').click(); const d = o.p.locator('dialog'); const vieux = await d.getByLabel('Quantité en stock').count(); await o.p.locator('dialog').getByRole('button', { name: 'Fermer' }).click(); await o.fenetre('Nouveau lot', { 'Numéro de lot': num, Produit: prod, Fournisseur: four, 'Quantité achetée': q, ...(vieux ? { 'Quantité en stock': q } : {}), 'Fabriqué le': jour(-5), 'Site et ligne': 'Ligne 1', 'Origine des matières': 'Zone contrôlée' }); };
export const LIV = (l, c, q, t, plus = {}) => ({ Lot: l, Client: c, Quantité: q, Transporteur: t, ...plus });
export const livrer = async (o, ...a) => { await o.va('affaires'); await o.fenetre('Nouvelle livraison', LIV(...a)); return o.p.url().split('/').at(-1); };
export const nonLivrable = async (o, motif, ...a) => { await o.va('affaires'); await o.refuse('Nouvelle livraison', LIV(...a), motif); };
export const analyse = (o, l, param, valeur, limite, conforme = 'Oui', plus = {}) => o.fiche('analyses', { Lot: l, Analyse: param, Résultat: valeur, 'Limite (nombre)': limite, Conforme: conforme, ...plus });
export async function dossierLivraison(o, id) { await o.va(`livraisons/${id}`); for (let i = 0; i < 12; i++) { const f = o.p.locator('main .pieces input[type=file]'); if (!await f.count()) break; await f.first().setInputFiles(fic()); await o.p.waitForTimeout(60); } }
export const demandeAnalyse = async (o, c, v) => { await o.va('clients'); await o.p.getByRole('link', { name: c }).first().click(); await o.voir('Ce que ce client demande'); await o.fenetre('Ajouter une analyse demandée', v); };
export async function changement(o, titre, c, prod, four, point, valeur) {
  await o.va('affaires'); await o.fenetre('Nouvelle affaire', { 'Que se passe': titre, Client: c, Produit: prod, Fournisseur: four, Détail: 'Demande reçue par écrit' }); const url = o.p.url().split('#/')[1];
  for (const x of await o.p.locator('.cases input').all()) await x.check(); const ligne = o.p.getByRole('row', { name: new RegExp(point) }).first(); await o.fenetre(ligne.getByRole('button', { name: 'Modifier' }), { 'Demande du client': valeur });
  await o.b('Préparer l’envoi au fournisseur').click(); await o.b('C’est envoyé').click(); await o.ferme(); return url;
}
export async function reclamer(o, titre, c, livraison) { await o.va('qualite/nouveau'); await o.p.getByLabel('En une phrase').fill(titre); await o.p.getByRole('combobox', { name: 'Client', exact: true }).selectOption({ label: c }); await o.p.getByLabel(/Livraison concernée/).selectOption(livraison); await o.b('Enregistrer').click(); await o.voir('Les faits'); return o.p.url().split('#/')[1]; }
export async function exercice(o, l, vrai = false) {
  await o.va(`retrait/${l}`); await o.p.getByLabel('Pourquoi ?').fill(vrai ? 'Corps étranger signalé' : 'Exercice annuel'); await o.b(vrai ? 'Lancer un vrai retrait' : 'Faire un exercice').click(); await o.voir('Étapes'); return o.p.url().split('#/')[1];
}
export async function finirRetrait(o) {
  await o.voir('Étapes'); await o.p.locator('.etapes li').first().waitFor();  for (const x of await o.p.locator('.etapes input[type=checkbox]').all()) await x.check(); for (const x of await o.p.locator('input[aria-label^="Quantité retrouvée"]').all()) await x.fill(await x.getAttribute('max'));
  for (const [n, v] of [['Conclusion', 'Tous les clients joints'], ['Ce qu’il faut améliorer', 'Vérifier les numéros chaque trimestre']]) { const x = o.p.getByLabel(n, { exact: true }); if (await x.count()) await x.fill(v); } await o.b('Terminer et garder le compte rendu').click(); await o.p.waitForTimeout(100);
}
/** `ecart` : note d'un écart à relever sur le premier point, comme dans un vrai audit. */
export async function auditer(o, auditeurs, ecart = '') {
  await o.va('audits'); await o.p.locator('details.etape').evaluateAll((l) => l.forEach((x) => { x.open = true; })); const e = o.p.locator('details.etape'); const n = await e.count();
  for (let i = 0; i < n; i++) { const x = e.nth(i); const s = o.p.getByLabel(`Auditeur, étape ${i + 1}`, { exact: true }); if (!await s.inputValue()) { if (auditeurs === 'externe') await s.selectOption('externe'); else await s.selectOption(await s.locator('option:not([disabled])').nth(1).getAttribute('value')); } const pr = x.getByRole('button', { name: 'Proposer' }); if (await pr.count()) await pr.click(); const so = !await x.locator('.exemples > div').count() && await pr.count(); const r = x.getByLabel(so ? 'Sans objet' : 'Conforme', { exact: true }); const m = await r.count(); for (let k = 0; k < m; k++) await r.nth(k).check(); if (ecart && !i) await x.getByLabel('Écart', { exact: true }).first().check(); for (const t of await x.locator('input[placeholder], textarea').all()) if (await t.isVisible() && !await t.inputValue()) await t.fill(ecart && !i ? ecart : 'Dossiers vus avec le responsable'); }
  const ex = o.p.getByLabel(/^Nom de l’auditeur|auditeur extérieur/i); if (await ex.count()) await ex.first().fill('Cabinet extérieur');
  await o.p.locator('textarea[aria-label=Conclusion]').fill('Système en place'); for (const c of await o.p.locator('fieldset', { hasText: 'Résultat présenté' }).locator('input').all()) await c.check(); await o.b('Terminer l’audit').click(); await o.p.waitForTimeout(150); const m = await o.p.locator('main [role=alert]').allInnerTexts(); if (m.length) throw new Error(m.join(' ')); await o.voir(/Ce document ne change plus/);
}
export async function revue(o, equipe) {
  await o.suis(equipe.Direction); await o.va('direction/revue'); await o.b('Préparer une revue').click(); const s = o.b('Signer et figer'); await s.waitFor(); for (const c of await o.p.locator('main fieldset input[type=checkbox]').all()) await c.check(); for (const t of await o.p.locator('textarea[aria-label^="Avis"]').all()) await t.fill('Examiné'); await o.p.getByLabel('Décision', { exact: true }).fill('Continuer le suivi'); await o.b('Ajouter').click(); await o.p.getByLabel('Conclusion').fill('Le système fonctionne.'); await s.click(); await o.voir(/^Signée par/); await o.suis(equipe['Qualité']);
}
/** Le consultant regarde ce qui manque encore. */
export async function controle(o) { await o.va('consultant'); await o.p.waitForTimeout(100); await o.p.screenshot({ path: `captures/brokers/${o.nom}-controle.png`, fullPage: true }); const l = await o.p.locator('main tbody tr').evaluateAll((r) => r.map((x) => [x.cells[0].innerText.split('\n')[0], x.cells[3]?.querySelector('.pastille')?.textContent])); if (l.length !== 101 || !l.some(([, e]) => e === 'Preuve manquante')) throw new Error(`tableau mal lu : ${l.length} lignes, ${JSON.stringify(l.filter(([n]) => n === '2.2.2' || n === '1.1.1'))}`); const c = {}; for (const [n, e] of l) (c[e] ??= []).push(n); return c; }
export async function direction(o) { await o.fiche('objectifs', { 'Bon résultat': 'Au moins la cible' }); await o.fiche('moyens', { Décision: 'Accordé' }); await o.fiche('infos'); await o.fiche('culture'); await o.fiche('veille', { Décision: 'Rien à changer' }); }

export const E4 = { Direction: 'Ana Roy', Qualité: 'Bob Lenoir', Achats: 'Carla Petit', Logistique: 'Dan Moreau' }; export const E2 = { Direction: 'Ana Roy', Qualité: 'Bob Lenoir', Achats: 'Ana Roy', Logistique: 'Bob Lenoir' };
export const COMPLET = { Situation: 'Sous notre responsabilité' };
