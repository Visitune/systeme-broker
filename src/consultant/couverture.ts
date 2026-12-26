// Réservé aux consultants : seul endroit où figurent les numéros. Aucun texte de référentiel.
import { avancement } from '../metier/fournisseurs';
import { demandesClients, dossierProbleme, prestataireCouvert, resteProbleme, retraitComplet, risquesModifiesDepuis, trousPermanence } from '../metier/enchainements';
import { aujourdhui, bilan, certificatValable, dansNJours, ecartsSpec, statutDate, etudeARevoir, peutVerifier } from '../metier/regles';
import { fichesActuelles, registre } from '../metier/registres';
import { dossierLivraison, vueRisques } from '../metier/suivi';
import { aLire, besoinsDe, competence, enVigueur } from '../metier/systeme';
import type { Etat } from '../metier/types';

export type StatutPreuve = 'ok' | 'ancien' | 'manque' | 'aucun' | 'na';
/** Compte objet par objet : une seule fiche ne vaut pas pour tous les produits ou fournisseurs. */
export interface Compte { fait: number; total: number; manquants: string[] }
export interface Preuve { nom: string; lien: string; statut: (s: Etat) => StatutPreuve; compte?: (s: Etat) => Compte }
type Objets = (s: Etat) => [string, boolean][];
const compter = (l: [string, boolean][]): Compte => ({ fait: l.filter(([, x]) => x).length, total: l.length, manquants: l.filter(([, x]) => !x).map(([n]) => n) });
const selon = (c: Compte): StatutPreuve => !c.total ? 'aucun' : !c.fait ? 'manque' : c.fait < c.total ? 'ancien' : 'ok';
const doc = (code: string): Preuve => ({ nom: code, lien: `documents/${code}`, statut: (s) => { const d = s.documents.find((x) => x.code === code); return !d || !enVigueur(d) ? 'manque' : statutDate(d.revue) === 'depasse' ? 'ancien' : 'ok'; } });
const ecr = (nom: string, lien: string, f: (s: Etat) => StatutPreuve | boolean): Preuve => ({ nom, lien, statut: (s) => { const x = f(s); return x === true ? 'ok' : x === false ? 'manque' : x; } });
/** Preuve comptée par objet. `vide` : ce que vaut une liste sans aucun objet. */
const par = (nom: string, lien: string, f: Objets, vide: StatutPreuve = 'manque'): Preuve => ({ nom, lien, compte: (s) => compter(f(s)), statut: (s) => { const c = compter(f(s)); return c.total ? selon(c) : vide; } });

const signees = (s: Etat, r: string) => s.fiches.filter((f) => f.registre === r && f.signee);
const produits = (s: Etat) => s.produits.filter((p) => !p.archive), clients = (s: Etat) => s.clients.filter((c) => !c.archive), fournisseurs = (s: Etat) => s.fournisseurs.filter((f) => !f.archive && f.decision.statut !== 'bloque');
const presta = (s: Etat) => fournisseurs(s).filter((f) => f.type === 'Transporteur' || f.type === 'Entrepôt');
const a = (s: Etat, r: string, champ: string, id: string) => signees(s, r).some((f) => f.valeurs[champ] === id);
const parProduit = (r: string): Objets => (s) => produits(s).map((p) => [p.nom, a(s, r, 'produit', p.id)]);
const colonne = (i: number): Objets => (s) => vueRisques(s).filter((v) => !v.cellules[i].so).map((v) => [v.produit.nom, !!v.cellules[i].niveau]);
/** Registres qui doivent couvrir chaque objet. */
const OBJETS: Record<string, Objets> = {
  postes: (s) => s.equipe.map((p) => [p.nom, a(s, 'postes', 'personne', p.id)]), descriptions: parProduit('descriptions'), emballages: parProduit('emballages'), etiquettes: parProduit('etiquettes'), plan: parProduit('plan'), fraude: colonne(2), origines: colonne(3),
  evaluations: (s) => fournisseurs(s).map((f) => [f.nom, a(s, 'evaluations', 'fournisseur', f.id)]), malveillance: (s) => fournisseurs(s).filter((f) => f.type !== 'Laboratoire').map((f) => [f.nom, a(s, 'malveillance', 'fournisseur', f.id)]),
  contrats: (s) => clients(s).map((c) => [c.nom, a(s, 'contrats', 'client', c.id)]),
  // L'accord n'a de sens que pour un produit sous notre responsabilité, livré à ce client.
  acceptations: (s) => { const vus = new Set<string>(); return s.livraisons.flatMap((l): [string, boolean][] => { const p = s.produits.find((x) => x.id === s.lots.find((y) => y.numero === l.lot)?.produitId); const k = `${p?.id}|${l.clientId}`; if (!p || p.responsabilite !== 'complete' || vus.has(k)) return []; vus.add(k); return [[`${p.nom}, ${s.clients.find((c) => c.id === l.clientId)?.nom}`, signees(s, 'acceptations').some((f) => f.valeurs.produit === p.id && f.valeurs.client === l.clientId)]]; }); },
  analyses: (s) => [...new Set(signees(s, 'plan').map((f) => f.valeurs.produit))].filter((id) => s.lots.some((l) => l.produitId === id)).map((id) => { const lots = s.lots.filter((l) => l.produitId === id).map((l) => l.numero); return [s.produits.find((p) => p.id === id)?.nom ?? '?', signees(s, 'analyses').some((f) => lots.includes(f.valeurs.lot))]; }),
};
/** Registres remplis seulement quand l'événement arrive. */
const EVENEMENTS = ['infos-client', 'organisme', 'blocages', 'changements', 'developpements', 'audits-fournisseurs', 'questionnaires', 'echantillons'];
const reg = (id: string): Preuve => {
  const objets = OBJETS[id]; const vide = id === 'acceptations' || id === 'fraude' ? 'aucun' : 'manque';
  return { nom: registre(id)?.titre ?? `? ${id}`, lien: `r/${id}`, compte: objets && ((s) => compter(objets(s))), statut: (s) => {
    const r = registre(id); if (!r) return 'manque'; const toutes = s.fiches.filter((f) => f.registre === id);
    if (!toutes.length && EVENEMENTS.includes(id)) return 'aucun'; if (toutes.some((f) => !f.signee) && EVENEMENTS.includes(id)) return 'ancien';
    if (objets) { const l = objets(s); const st = l.length ? selon(compter(l)) : vide; if (st !== 'ok') return st; }
    const f = fichesActuelles(r, s.fiches).filter((x) => x.signee); return !f.length ? 'manque' : r.echeance && f.some((x) => statutDate(x.valeurs[r.echeance!]) === 'depasse') ? 'ancien' : 'ok';
  } };
};
const UN_AN = 366 * 864e5; const annuel = (d?: string): StatutPreuve => !d ? 'manque' : Date.now() - Date.parse(d) > UN_AN ? 'ancien' : 'ok';

const lus = par('Documents lus par l’équipe', 'documents', (s) => s.documents.map((d) => [d.titre, !!enVigueur(d) && !aLire(d, s).length]));
const orga = par('Organigramme et suppléants', 'equipe', (s) => s.equipe.map((p) => [p.nom, !!p.suppleant && p.suppleant !== p.nom && s.equipe.some((x) => x.nom === p.suppleant)]));
const revue = ecr('Revue de direction signée', 'direction/revue', (s) => annuel(s.revues.filter((r) => r.signee).map((r) => r.date).sort().at(-1)));
const etude = ecr('Étude de risques validée', 'systeme/risques', (s) => !s.etudes.some((e) => e.dangers.length || e.fichiers?.length) ? 'manque' : s.etudes.every((e) => { const d = s.diagrammes.find((x) => x.id === e.diagrammeId); return d && !etudeARevoir(d, e); }) ? 'ok' : 'ancien');
const etudies = par('Produits dans l’étude de risques', 'systeme/synthese', colonne(0));
const diag = ecr('Diagramme', 'systeme/diagrammes', (s) => s.diagrammes.some((d) => d.noeuds.length > 2));
const mat = ecr('Tableau des formations', 'equipe/formations', (s) => { const e = s.equipe.flatMap((p) => besoinsDe(s, p).map((x) => competence(s, p.id, x).etat)); const bon = e.filter((x) => x === 'ok' || x === 'bientot').length; return !bon ? 'manque' : bon < e.length ? 'ancien' : 'ok'; });
const affaire = ecr('Affaires et comparaison', 'affaires', (s) => !s.affaires.length ? 'aucun' : s.affaires.some((x) => !x.validee && !x.refusee && x.ouverte < dansNJours(-60)) ? 'ancien' : 'ok');
const specs = par('Spécifications acceptées par le fournisseur', 'produits', (s) => produits(s).map((p) => [p.nom, p.spec.length > 0 && !ecartsSpec(p.spec).length && !(p.parClient ?? []).some((x) => ecartsSpec(x.spec).length)]));
const four = par('Dossiers fournisseurs complets', 'fournisseurs', (s) => fournisseurs(s).map((f) => { const v = avancement(f, s); return [f.nom, f.decision.statut === 'approuve' && v.bon >= v.total]; }));
const certif = par('Certificats et accords clients', 'fournisseurs', (s) => fournisseurs(s).filter((f) => f.type === 'Fabricant').map((f) => [f.nom, f.certificats.some((c) => certificatValable(c)) || f.accords.some((x) => !x.fin || x.fin >= aujourdhui())]));
const prest = par('Prestataires : certificat ou contrat', 'fournisseurs', (s) => presta(s).map((f) => [f.nom, prestataireCouvert(f, s)]));
const exig = par('Analyses exigées par les clients', 'clients', (s) => [...demandesClients(s).map((x): [string, boolean] => [`${x.client.nom} : ${x.d.parametre}`, !x.probleme]), ...clients(s).filter((c) => !c.analyses?.length).map((c): [string, boolean] => [`${c.nom} : à demander`, !!c.sansAnalyses])]);
const veille = ecr('Suites de la veille', 'r/veille', (s) => { const l = signees(s, 'veille').filter((f) => /risques/.test(f.valeurs.decision ?? '')); return !l.length ? 'aucun' : l.every((f) => risquesModifiesDepuis(s, f.valeurs.date)) ? 'ok' : 'ancien'; });
const lots = par('Lots : quantités expliquées', 'lots', (s) => s.lots.map((l) => [l.numero, !bilan(l, s.livraisons).ecart])), livr = par('Livraisons : pièces classées', 'affaires', (s) => s.livraisons.map((l) => { const d = dossierLivraison(l, s); return [l.id, d.bon === d.total]; }));
const audits = ecr('Audits internes', 'audits', (s) => annuel(s.audits.filter((x) => x.fait && x.sections.length > 1).map((x) => x.fait!).sort().at(-1)));
// Un problème terminé doit être complet ; un problème ouvert ne doit pas traîner sans action.
const pbs = par('Problèmes et causes', 'qualite', (s) => s.problemes.map((p) => [p.titre, p.clos ? !resteProbleme(p, s).length : p.date >= dansNJours(-14) || (p.causes.length > 0 && p.actions.length > 0)]), 'aucun'), bil = ecr('Bilan des réclamations', 'qualite/bilan', (s) => s.problemes.some((p) => p.type === 'Réclamation client') ? 'ok' : 'aucun');
const actions = par('Actions suivies', 'qualite/actions', (s) => s.problemes.flatMap((p) => p.actions).map((x) => [x.texte, !!x.faite || statutDate(x.pour) !== 'depasse']), 'aucun');
const effet = par('Vérification du résultat', 'qualite/actions', (s) => s.problemes.flatMap((p) => p.actions).filter((x) => x.faite).map((x) => [x.texte, !peutVerifier(x)]), 'aucun');
const infos = par('Clients informés d’un risque', 'qualite', (s) => s.problemes.filter((p) => p.gravite === 'Santé' && dossierProbleme(p, s).lot).map((p) => [p.titre, !resteProbleme(p, s).some((x) => /^informer/.test(x))]), 'aucun');
const crise = par('Fiche de crise : urgences des clients', 'crise', (s) => clients(s).map((c) => [c.nom, !!c.contact.urgence])), perm = ecr('Permanence du jour', 'r/permanences', (s) => { const t = trousPermanence(s); return t[0] === aujourdhui() ? 'manque' : t.length ? 'ancien' : 'ok'; });
const retr = ecr('Exercice de retrait complet', 'crise/exercices', (s) => annuel(s.retraits.filter((r) => retraitComplet(r, s)).map((r) => r.debut).sort().at(-1)));
const identite = ecr('Nom et adresse connus de l’organisme', 'r/organisme', (s) => s.societe.trim() === s.identite.societe.trim() && s.profil.adresse.trim() === s.identite.adresse.trim());
const enr = ecr('Registres : fiches signées à temps', 'enregistrements', (s) => !s.fiches.some((f) => f.signee) ? 'manque' : s.fiches.some((f) => !f.signee && f.creee < dansNJours(-30)) ? 'ancien' : 'ok');
// Pas encore construit : le contrôle ne doit pas prétendre le contraire.
const acces = ecr('Accès par personne, à construire', 'enregistrements', () => false), copie = ecr('Sauvegarde', 'reglages/donnees', (s) => !s.sauvegarde ? 'manque' : Date.now() - Date.parse(s.sauvegarde) > 8 * 864e5 ? 'ancien' : 'ok');

export const NOMBRES: [string, number][] = [['1.1', 3], ['1.2', 7], ['1.3', 2], ['2.1', 4], ['2.2', 4], ['2.3', 9], ['3', 4], ['4.1', 3], ['4.2', 4], ['4.3', 8], ['4.4', 8], ['4.5', 4], ['4.6', 4], ['4.7', 5], ['4.8', 2], ['5.1', 4], ['5.2', 6], ['5.3', 2], ['5.4', 4], ['5.5', 4], ['5.6', 5], ['5.7', 3], ['6', 2]];
export const NUMEROS = NOMBRES.flatMap(([p, n]) => Array.from({ length: n }, (_, i) => `${p}.${i + 1}`));
export const KO = ['1.2.2', '2.3.1', '4.2.2', '4.6.1', '5.1.1', '5.2.2', '5.5.2', '5.7.2'];

export const COUVERTURE: Record<string, Preuve[]> = {
  '1.1.1': [doc('POL-01'), lus], '1.1.2': [reg('objectifs'), doc('PRO-18')], '1.1.3': [reg('infos'), doc('PRO-18')],
  '1.2.1': [orga, reg('postes')], '1.2.2': [doc('POL-01'), reg('moyens'), reg('objectifs')], '1.2.3': [reg('postes'), audits], '1.2.4': [lus, doc('MAN-01'), audits], '1.2.5': [reg('veille'), veille, doc('PRO-17')], '1.2.6': [reg('infos-client'), infos, doc('MOD-07')], '1.2.7': [reg('organisme'), identite, doc('PRO-18')],
  '1.3.1': [revue, doc('PRO-18')], '1.3.2': [revue, actions],
  '2.1.1': [doc('MAN-01'), enr], '2.1.2': [doc('PRO-01')], '2.1.3': [lus, doc('PRO-01')], '2.1.4': [specs, doc('PRO-01')],
  '2.2.1': [enr], '2.2.2': [doc('PRO-01'), enr, acces], '2.2.3': [enr, doc('PRO-01')], '2.2.4': [enr, doc('PRO-01'), copie],
  '2.3.1': [etude, etudies, doc('PRO-09')], '2.3.2': [reg('evaluations'), four], '2.3.3': [etude, doc('PRO-09')], '2.3.4': [reg('equipe-risques'), mat], '2.3.5': [reg('descriptions'), diag], '2.3.6': [etude], '2.3.7': [etude, doc('PRO-09')], '2.3.8': [etude, reg('plan')], '2.3.9': [etude],
  '3.1': [reg('postes'), mat], '3.2': [mat, reg('programmes')], '3.3': [reg('formations'), doc('PRO-15')], '3.4': [reg('programmes')],
  '4.1.1': [reg('contrats'), affaire, doc('PRO-02')], '4.1.2': [reg('contrats'), affaire, reg('changements')], '4.1.3': [affaire, prest, doc('MOD-02'), doc('MOD-03')],
  '4.2.1': [specs, reg('acceptations')], '4.2.2': [affaire, specs, exig], '4.2.3': [reg('acceptations')], '4.2.4': [doc('PRO-03')],
  '4.3.1': [doc('PRO-04'), reg('developpements')], '4.3.2': [reg('developpements')], '4.3.3': [reg('developpements')], '4.3.4': [reg('developpements')], '4.3.5': [reg('etiquettes'), doc('PRO-03')], '4.3.6': [reg('descriptions'), reg('developpements')], '4.3.7': [reg('developpements'), affaire], '4.3.8': [reg('developpements')],
  '4.4.1': [doc('PRO-05'), four], '4.4.2': [doc('PRO-05'), four], '4.4.3': [doc('PRO-05'), reg('evaluations')], '4.4.4': [certif, doc('MOD-05')], '4.4.5': [reg('origines')], '4.4.6': [reg('evaluations'), reg('audits-fournisseurs')], '4.4.7': [reg('plan'), reg('analyses'), reg('fraude')], '4.4.8': [reg('questionnaires'), certif],
  '4.5.1': [reg('emballages')], '4.5.2': [reg('emballages'), doc('MOD-04')], '4.5.3': [reg('emballages'), doc('PRO-03')], '4.5.4': [reg('etiquettes')],
  '4.6.1': [lots, livr, doc('PRO-07')], '4.6.2': [reg('tracabilite')], '4.6.3': [reg('tracabilite'), lots], '4.6.4': [reg('echantillons'), lots],
  '4.7.1': [reg('equipe-risques'), mat], '4.7.2': [reg('fraude'), doc('PRO-10')], '4.7.3': [reg('fraude'), doc('PRO-10')], '4.7.4': [reg('fraude')], '4.7.5': [reg('fraude'), doc('MOD-01')],
  '4.8.1': [prest, doc('MOD-03'), reg('transports')], '4.8.2': [doc('MAN-01')],
  '5.1.1': [audits, doc('PRO-16')], '5.1.2': [audits], '5.1.3': [audits, mat], '5.1.4': [audits, actions],
  '5.2.1': [doc('PRO-08'), reg('analyses')], '5.2.2': [exig, reg('plan'), reg('analyses')], '5.2.3': [reg('plan')], '5.2.4': [reg('plan')], '5.2.5': [reg('analyses'), doc('PRO-08')], '5.2.6': [reg('veille'), veille, reg('plan')],
  '5.3.1': [doc('PRO-12'), reg('blocages'), doc('MOD-02')], '5.3.2': [reg('blocages'), doc('PRO-12')],
  '5.4.1': [doc('PRO-13'), pbs], '5.4.2': [pbs, actions], '5.4.3': [pbs, bil], '5.4.4': [bil, revue],
  '5.5.1': [doc('PRO-14'), reg('contacts'), crise], '5.5.2': [doc('PRO-14'), doc('MOD-06'), retr], '5.5.3': [crise, perm, reg('contacts')], '5.5.4': [retr],
  '5.6.1': [doc('PRO-12')], '5.6.2': [doc('PRO-12'), reg('blocages')], '5.6.3': [mat, lus], '5.6.4': [reg('blocages'), pbs], '5.6.5': [reg('blocages'), doc('PRO-12')],
  '5.7.1': [doc('PRO-13'), pbs], '5.7.2': [actions], '5.7.3': [actions, effet], '6.1': [reg('malveillance'), doc('MOD-02')], '6.2': [reg('malveillance'), doc('PRO-11')],
};
/** Numéros vérifiés par chaque point de l'audit interne, dans l'ordre des points de l'étape. */
const PAR_ETAPE: Record<string, string[]> = {
  demande: ['4.1.1', '4.1.2', '4.1.3', '4.2.1 4.2.3', '4.2.4', '4.2.2'],
  fournisseur: ['4.4.4', '2.3.2', '4.4.1 4.4.2 4.4.3', '4.4.6', '4.4.5', '4.4.7', '4.4.8', '4.7.5', '6.1', '6.2', '4.8.1', '4.8.2'],
  produit: ['4.5.1', '4.5.2', '4.5.3', '4.5.4', '4.3.5', '5.2.2', '5.2.1', '5.2.4', '5.2.3', '5.2.5', '5.2.6'],
  lot: ['4.6.1', '4.6.2', '4.6.3', '4.6.4'],
  probleme: ['5.4.1', '5.4.2', '5.4.3', '5.4.4', '5.7.1', '5.7.2', '5.7.3', '5.3.1', '5.3.2', '5.6.1', '5.6.2', '5.6.3', '5.6.4', '5.6.5'],
  crise: ['5.5.1', '5.5.2', '5.5.3', '5.5.4'],
  risques: ['2.3.1', '2.3.3', '2.3.4', '2.3.5', '2.3.6', '2.3.7', '2.3.8', '2.3.9', '4.7.1', '4.7.2', '4.7.3', '4.7.4'],
  developpement: ['4.3.1', '4.3.2', '4.3.3', '4.3.4', '4.3.6', '4.3.7', '4.3.8'],
  equipe: ['3.1', '3.2', '3.3', '3.4', '1.1.1', '1.2.3', '1.2.4', '1.1.3'],
  direction: ['1.1.2', '1.2.1', '1.2.2', '1.2.5', '1.2.6', '1.2.7', '1.3.1', '1.3.2'],
  documents: ['2.1.1', '2.1.2', '2.1.3', '2.1.4', '2.2.1', '2.2.2', '2.2.3', '2.2.4', '5.1.1', '5.1.2', '5.1.3', '5.1.4'],
};
export const POINTS: Record<string, string[]> = Object.fromEntries(Object.entries(PAR_ETAPE).flatMap(([e, l]) => l.map((x, i) => [`${e}-${i + 1}`, x.split(' ')])));
/** Où ce numéro est vérifié dans le programme réel du client, et le dernier résultat. */
export function auditDe(n: string, s: Etat): { etape: string; point: string; resultat?: 'oui' | 'ecart' | 'so'; date?: string } | null {
  for (const t of s.themes) for (const p of t.points) if (p.texte.trim() && POINTS[p.id]?.includes(n)) {
    const v = [...s.audits].sort((a, b) => (b.fait ?? b.prevu).localeCompare(a.fait ?? a.prevu)).flatMap((a) => a.sections.flatMap((x) => x.points.filter((q) => q.id === p.id && q.resultat).map((q) => ({ resultat: q.resultat, date: x.date }))))[0];
    return { etape: t.titre, point: p.texte, ...v };
  }
  return null;
}
/** Un point éliminatoire ne s'écarte pas. */
export const ecartable = (n: string) => !KO.includes(n);
export function statutNumero(n: string, s: Etat): StatutPreuve {
  if (s.nonApplicables[n] && ecartable(n)) return 'na';
  const l = COUVERTURE[n].map((p) => p.statut(s)); return l.includes('manque') ? 'manque' : l.includes('ancien') ? 'ancien' : l.includes('aucun') ? 'aucun' : 'ok';
}
