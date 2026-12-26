// Réservé aux consultants : seul endroit où figurent les numéros. Aucun texte de référentiel.
import { avancement } from '../metier/fournisseurs';
import { aujourdhui, certificatValable, statutDate, etudeARevoir, peutVerifier } from '../metier/regles';
import { fichesActuelles, registre } from '../metier/registres';
import { aLire, besoinsDe, competence, enVigueur } from '../metier/systeme';
import type { Etat } from '../metier/types';

export type StatutPreuve = 'ok' | 'ancien' | 'manque';
export interface Preuve { nom: string; lien: string; statut: (s: Etat) => StatutPreuve }
const doc = (code: string): Preuve => ({ nom: code, lien: `documents/${code}`, statut: (s) => { const d = s.documents.find((x) => x.code === code); return !d || !enVigueur(d) ? 'manque' : statutDate(d.revue) === 'depasse' ? 'ancien' : 'ok'; } });
const reg = (id: string): Preuve => ({ nom: registre(id)?.titre ?? `? ${id}`, lien: `r/${id}`, statut: (s) => { const r = registre(id); if (!r) return 'manque'; const f = fichesActuelles(r, s.fiches).filter((x) => x.signee); return !f.length ? 'manque' : r.echeance && f.some((x) => statutDate(x.valeurs[r.echeance!]) === 'depasse') ? 'ancien' : 'ok'; } });
const ecr = (nom: string, lien: string, f: (s: Etat) => StatutPreuve | boolean): Preuve => ({ nom, lien, statut: (s) => { const x = f(s); return x === true ? 'ok' : x === false ? 'manque' : x; } });

const lus = ecr('Documents lus par l’équipe', 'documents', (s) => s.documents.some((d) => enVigueur(d)) && s.documents.every((d) => !aLire(d, s).length));
const orga = ecr('Organigramme et suppléants', 'equipe', (s) => s.equipe.every((p) => p.suppleant && p.suppleant !== p.nom));
const revue = ecr('Revue de direction signée', 'direction/revue', (s) => { const d = s.revues.filter((r) => r.signee).map((r) => r.date).sort().at(-1); return !d ? 'manque' : Date.now() - Date.parse(d) > 366 * 864e5 ? 'ancien' : 'ok'; });
const etude = ecr('Étude de risques validée', 'systeme/risques', (s) => s.etudes.some((e) => e.dangers.length || e.fichiers?.length) && s.etudes.every((e) => { const d = s.diagrammes.find((x) => x.id === e.diagrammeId); return d && !etudeARevoir(d, e); }) ? 'ok' : 'ancien');
const diag = ecr('Diagramme', 'systeme/diagrammes', (s) => s.diagrammes.some((d) => d.noeuds.length > 2));
const mat = ecr('Tableau des formations', 'equipe/formations', (s) => { const e = s.equipe.flatMap((p) => besoinsDe(s, p).map((x) => competence(s, p.id, x).etat)); return !e.length || e.includes('manque') ? 'manque' : e.includes('perime') ? 'ancien' : 'ok'; });
const affaire = ecr('Affaires et comparaison', 'affaires', (s) => s.affaires.length > 0);
const specs = ecr('Spécifications', 'produits', (s) => s.produits.length > 0 && s.produits.every((p) => p.spec.length));
const four = ecr('Dossiers fournisseurs', 'fournisseurs', (s) => s.fournisseurs.length > 0 && s.fournisseurs.filter((f) => f.decision.statut === 'approuve').every((f) => f.pieces.length) ? (s.fournisseurs.filter((f) => f.decision.statut === 'approuve' && !f.archive).some((f) => { const a = avancement(f, s); return a.bon < a.total; }) ? 'ancien' : 'ok') : 'manque');
const certif = ecr('Certificats et accords clients', 'fournisseurs', (s) => s.fournisseurs.length > 0 && s.fournisseurs.filter((f) => f.decision.statut === 'approuve' && f.type === 'Fabricant').every((f) => f.certificats.some((c) => certificatValable(c)) || f.accords.some((a) => !a.fin || a.fin >= aujourdhui())));
const lots = ecr('Liste des lots', 'lots', (s) => s.lots.length > 0), livr = ecr('Livraisons', 'affaires', (s) => s.livraisons.length > 0);
const audits = ecr('Audits internes', 'audits', (s) => { const d = s.audits.filter((a) => a.fait && a.sections.length > 1).map((a) => a.fait!).sort().at(-1); return !d ? 'manque' : Date.now() - Date.parse(d) > 366 * 864e5 ? 'ancien' : 'ok'; });
const pbs = ecr('Problèmes et causes', 'qualite', (s) => s.problemes.length > 0), bil = ecr('Bilan des réclamations', 'qualite/bilan', (s) => s.problemes.length > 0);
const actions = ecr('Actions suivies', 'qualite/actions', (s) => { const a = s.problemes.flatMap((p) => p.actions); return !a.length ? 'manque' : a.some((x) => !x.faite && statutDate(x.pour) === 'depasse') ? 'ancien' : 'ok'; });
const effet = ecr('Vérification du résultat', 'qualite/actions', (s) => { const a = s.problemes.flatMap((p) => p.actions); return !a.length ? 'manque' : a.some((x) => peutVerifier(x)) ? 'ancien' : 'ok'; });
const crise = ecr('Fiche de crise', 'crise', (s) => !s.clients.length ? 'manque' : s.clients.every((c) => c.archive || c.contact.urgence) ? 'ok' : 'ancien'), perm = ecr('Permanence du jour', 'r/permanences', (s) => { const j = aujourdhui(); return s.fiches.some((f) => f.registre === 'permanences' && f.signee && f.valeurs.debut <= j && f.valeurs.fin >= j); });
const retr = ecr('Exercice de retrait', 'crise/exercices', (s) => { const d = s.retraits.filter((r) => r.fin).map((r) => r.debut).sort().at(-1); return !d ? 'manque' : Date.now() - Date.parse(d) > 366 * 864e5 ? 'ancien' : 'ok'; });
const enr = ecr('Registres et durées', 'enregistrements', () => true);
// Pas encore construits : la maquette ne doit pas prétendre le contraire.
const acces = ecr('Accès par personne, à construire', 'enregistrements', () => false), copie = ecr('Sauvegarde', 'reglages/donnees', (s) => !s.sauvegarde ? 'manque' : Date.now() - Date.parse(s.sauvegarde) > 8 * 864e5 ? 'ancien' : 'ok'), trace = ecr('Journal des changements', 'reglages/journal', () => true);

export const NOMBRES: [string, number][] = [['1.1', 3], ['1.2', 7], ['1.3', 2], ['2.1', 4], ['2.2', 4], ['2.3', 9], ['3', 4], ['4.1', 3], ['4.2', 4], ['4.3', 8], ['4.4', 8], ['4.5', 4], ['4.6', 4], ['4.7', 5], ['4.8', 2], ['5.1', 4], ['5.2', 6], ['5.3', 2], ['5.4', 4], ['5.5', 4], ['5.6', 5], ['5.7', 3], ['6', 2]];
export const NUMEROS = NOMBRES.flatMap(([p, n]) => Array.from({ length: n }, (_, i) => `${p}.${i + 1}`));
export const KO = ['1.2.2', '2.3.1', '4.2.2', '4.6.1', '5.1.1', '5.2.2', '5.5.2', '5.7.2'];

export const COUVERTURE: Record<string, Preuve[]> = {
  '1.1.1': [doc('POL-01'), lus], '1.1.2': [reg('objectifs'), doc('PRO-18')], '1.1.3': [reg('infos'), doc('PRO-18')],
  '1.2.1': [orga, reg('postes')], '1.2.2': [doc('POL-01'), reg('moyens'), reg('objectifs')], '1.2.3': [reg('postes'), audits], '1.2.4': [lus, doc('MAN-01'), audits], '1.2.5': [reg('veille'), doc('PRO-17')], '1.2.6': [reg('infos-client'), doc('MOD-07')], '1.2.7': [reg('organisme'), doc('PRO-18')],
  '1.3.1': [revue, doc('PRO-18')], '1.3.2': [revue, actions],
  '2.1.1': [doc('MAN-01'), enr], '2.1.2': [doc('PRO-01')], '2.1.3': [lus, doc('PRO-01')], '2.1.4': [specs, doc('PRO-01')],
  '2.2.1': [enr], '2.2.2': [doc('PRO-01'), enr, trace, acces], '2.2.3': [enr, doc('PRO-01')], '2.2.4': [enr, doc('PRO-01'), copie],
  '2.3.1': [etude, doc('PRO-09')], '2.3.2': [reg('evaluations'), four], '2.3.3': [etude, doc('PRO-09')], '2.3.4': [reg('equipe-risques'), mat], '2.3.5': [reg('descriptions'), diag], '2.3.6': [etude], '2.3.7': [etude, doc('PRO-09')], '2.3.8': [etude, reg('plan')], '2.3.9': [etude],
  '3.1': [reg('postes'), mat], '3.2': [mat, reg('programmes')], '3.3': [reg('formations'), doc('PRO-15')], '3.4': [reg('programmes')],
  '4.1.1': [reg('contrats'), affaire, doc('PRO-02')], '4.1.2': [reg('contrats'), affaire, reg('changements')], '4.1.3': [affaire, doc('MOD-02'), doc('MOD-03')],
  '4.2.1': [specs, reg('acceptations')], '4.2.2': [affaire, specs, reg('analyses')], '4.2.3': [reg('acceptations')], '4.2.4': [doc('PRO-03')],
  '4.3.1': [doc('PRO-04'), reg('developpements')], '4.3.2': [reg('developpements')], '4.3.3': [reg('developpements')], '4.3.4': [reg('developpements')], '4.3.5': [reg('etiquettes'), doc('PRO-03')], '4.3.6': [reg('descriptions'), reg('developpements')], '4.3.7': [reg('developpements'), affaire], '4.3.8': [reg('developpements')],
  '4.4.1': [doc('PRO-05'), four], '4.4.2': [doc('PRO-05'), four], '4.4.3': [doc('PRO-05'), reg('evaluations')], '4.4.4': [certif, doc('MOD-05')], '4.4.5': [reg('origines')], '4.4.6': [reg('evaluations'), reg('audits-fournisseurs')], '4.4.7': [reg('plan'), reg('analyses'), reg('fraude')], '4.4.8': [reg('questionnaires'), certif],
  '4.5.1': [reg('emballages')], '4.5.2': [reg('emballages'), doc('MOD-04')], '4.5.3': [reg('emballages'), doc('PRO-03')], '4.5.4': [reg('etiquettes')],
  '4.6.1': [lots, livr, doc('PRO-07')], '4.6.2': [reg('tracabilite')], '4.6.3': [reg('tracabilite'), lots], '4.6.4': [reg('echantillons'), lots],
  '4.7.1': [reg('equipe-risques'), mat], '4.7.2': [reg('fraude'), doc('PRO-10')], '4.7.3': [reg('fraude'), doc('PRO-10')], '4.7.4': [reg('fraude')], '4.7.5': [reg('fraude'), doc('MOD-01')],
  '4.8.1': [reg('contrats'), doc('MOD-03'), reg('transports')], '4.8.2': [doc('MAN-01')],
  '5.1.1': [audits, doc('PRO-16')], '5.1.2': [audits], '5.1.3': [audits, mat], '5.1.4': [audits, actions],
  '5.2.1': [doc('PRO-08'), reg('analyses')], '5.2.2': [reg('plan'), reg('analyses')], '5.2.3': [reg('plan')], '5.2.4': [reg('plan')], '5.2.5': [reg('analyses'), doc('PRO-08')], '5.2.6': [reg('veille'), reg('plan')],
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
export function statutNumero(n: string, s: Etat): StatutPreuve { const l = COUVERTURE[n].map((p) => p.statut(s)); return l.includes('manque') ? 'manque' : l.includes('ancien') ? 'ancien' : 'ok'; }
