import { decisionASuivre, evaluations, enUsage, avancement } from './fournisseurs';
import { aRevoir, retraitComplet } from './enchainements';
import { toutesDues } from './suivi';
import { aFaire, aujourdhui, dansNJours, etudeARevoir, statutDate, statutFournisseur, type Tache, lisible } from './regles';
import { etatAnalyse, fichesActuelles, listeDe, nombre, registre, registres } from './registres';
import type { DocumentSysteme, Etat, Fiche, Personne, VersionDocument } from './types';

/** Dans une petite équipe, une personne tient souvent plusieurs rôles. */
export const rolesDe = (p: Personne) => [p.role, ...(p.autresRoles ?? [])];
export const quiEst = (s: Etat, role: string) => s.equipe.find((p) => p.role === role) ?? s.equipe.find((p) => rolesDe(p).includes(role));
const BASE = ['Direction', 'Qualité', 'Achats', 'Logistique'];
/** Un rôle ajouté par le client (Commercial, Stagiaire…) suit d'office ce qui est demandé à tous, tant que rien n'est réglé pour lui. */
export const besoinsRole = (s: Pick<Etat, 'besoins'>, r: string) => s.besoins[r] ?? (s.besoins[BASE[0]] ?? []).filter((x) => BASE.every((b) => s.besoins[b]?.includes(x)));
export const besoinsDe = (s: Etat, p: Personne) => [...new Set(rolesDe(p).flatMap((r) => besoinsRole(s, r)))];
/** Un document destiné aux quatre rôles de base concerne toute l'équipe. */
export const doitLire = (d: DocumentSysteme, p: Personne) => BASE.every((b) => d.pour.includes(b)) || rolesDe(p).some((r) => d.pour.includes(r));

// ---- Documents
export const enVigueur = (d: DocumentSysteme): VersionDocument | undefined => d.versions.find((v) => v.etat === 'En vigueur');
export const enPreparation = (d: DocumentSysteme): VersionDocument | undefined => d.versions.find((v) => v.etat === 'Brouillon' || v.etat === 'En relecture');
/** {{societe}} et {{Rôle}} sont remplis avec les données de l'équipe. */
export function remplir(texte: string, s: Etat): string {
  return texte.replace(/\{\{([^}]+)\}\}/g, (t, k: string) => k === 'societe' ? s.societe : k === 'activite' || k === 'stockage' || k === 'adresse' ? s.profil[k].trim() || t : quiEst(s, k)?.nom ?? t);
}
export function approuver(d: DocumentSysteme, par: string, s: Etat, jour = aujourdhui()): string | null {
  const v = enPreparation(d);
  if (!v || v.etat !== 'En relecture') return 'Envoyer d’abord le document en relecture.';
  if (v.auteur === par) return 'L’auteur ne peut pas approuver son propre texte.';
  const f = remplir(v.texte, s);
  if (/\{\{/.test(f)) return `À remplir d’abord : ${[...new Set(f.match(/\{\{[^}]+\}\}/g))].join(', ')}. Voir Réglages ou Équipe.`;
  if (/à compléter/i.test(f)) return 'Le texte contient encore « à compléter ».';
  for (const x of d.versions) if (x.etat === 'En vigueur') x.etat = 'Archivé';
  Object.assign(v, { etat: 'En vigueur', fige: f, approuvePar: par, approuveLe: jour });
  const [a, m, j] = jour.split('-').map(Number); d.revue = dansNJours(365, new Date(a, m - 1, j));
  return null;
}
export const aLire = (d: DocumentSysteme, s: Etat) => { const v = enVigueur(d); return v ? s.equipe.filter((p) => doitLire(d, p) && !d.lus.some((l) => l.qui === p.id && l.version === v.n)) : []; };
/** Relu sans rien changer : la version reste, la date et la personne sont gardées. */
export function relire(d: DocumentSysteme, par: string, jour = aujourdhui()): void {
  const v = enVigueur(d); if (!v || enPreparation(d)) return; const [a, m, j] = jour.split('-').map(Number);
  (d.relectures ??= []).push({ date: jour, par, version: v.n }); d.revue = dansNJours(365, new Date(a, m - 1, j));
}
/** Une personne ou une donnée a changé depuis l'approbation. */
export const nomsPerimes = (d: DocumentSysteme, s: Etat) => { const v = enVigueur(d); return !!v?.fige && !enPreparation(d) && remplir(v.texte, s) !== v.fige; };
export function differences(avant: string, apres: string): { t: '=' | '+' | '-'; ligne: string }[] {
  const a = avant.split('\n'), b = apres.split('\n');
  const m = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) m[i][j] = a[i] === b[j] ? m[i + 1][j + 1] + 1 : Math.max(m[i + 1][j], m[i][j + 1]);
  const r: { t: '=' | '+' | '-'; ligne: string }[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { r.push({ t: '=', ligne: a[i++] }); j++; }
    else if (i < a.length && (j >= b.length || m[i + 1][j] >= m[i][j + 1])) r.push({ t: '-', ligne: a[i++] });
    else r.push({ t: '+', ligne: b[j++] });
  }
  return r.filter((x) => x.ligne.trim());
}

// ---- Fiches : une fiche signée ne se modifie plus, elle se corrige en gardant l'ancienne version.
export function corriger(f: Fiche, valeurs: Record<string, string>, motif: string, par: string, jour = aujourdhui()) {
  if (!f.signee) { f.valeurs = valeurs; return; }
  if (!motif.trim()) throw new Error('Une correction demande un motif.');
  f.corrections.push({ valeurs: f.valeurs, date: f.signee.date, par: f.signee.par, motif, champs: f.champs });
  f.valeurs = valeurs; f.signee = { date: jour, par };
}

// ---- Formation
export type Case = { etat: 'ok' | 'bientot' | 'manque' | 'perime' | 'sans'; date?: string };
export function competence(s: Etat, personneId: string, programmeId: string, jour = aujourdhui()): Case {
  const p = s.equipe.find((x) => x.id === personneId);
  if (!p || !besoinsDe(s, p).includes(programmeId)) return { etat: 'sans' };
  const prog = s.fiches.find((f) => f.id === programmeId);
  const f = s.fiches.filter((x) => x.registre === 'formations' && x.signee && x.valeurs.programme === programmeId && x.valeurs.resultat === 'Acquis' && listeDe(x.valeurs.signatures).includes(personneId)).sort((a, b) => b.valeurs.date.localeCompare(a.valeurs.date))[0];
  if (!f) return { etat: 'manque' };
  const [a, m, j] = f.valeurs.date.split('-').map(Number);
  const fin = dansNJours(0, new Date(a, m - 1 + (nombre(prog?.valeurs.mois) || 24), j));
  const [x, y, z] = jour.split('-').map(Number);
  return { etat: fin < jour ? 'perime' : fin <= dansNJours(60, new Date(x, y - 1, z)) ? 'bientot' : 'ok', date: fin };
}

// ---- Revue de direction : les faits viennent du travail quotidien.
export interface SectionRevue { id: string; titre: string; question: string; lien: string; faits: (s: Etat) => string[] }
const fiches = (s: Etat, r: string) => s.fiches.filter((f) => f.registre === r && f.signee);
const compte = (n: number, un: string, des: string) => `${n} ${n > 1 ? des : un}`;
export const SECTIONS_REVUE: SectionRevue[] = [
  { id: 'audits', titre: 'Audits', question: 'Que nous apprennent les audits ?', lien: 'audits', faits: (s) => { const a = s.audits.filter((x) => x.fait).sort((x, y) => y.fait!.localeCompare(x.fait!))[0]; if (!a) return ['Aucun audit interne terminé']; const p = a.sections.flatMap((x) => x.points); return [`${a.titre}, terminé le ${lisible(a.fait)} : ${p.length} points vus`, `${p.filter((x) => x.resultat === 'ecart').length} écart(s) relevé(s)`]; } },
  { id: 'clients', titre: 'Avis des clients', question: 'Nos clients sont-ils satisfaits ?', lien: 'qualite/bilan', faits: (s) => [compte(s.problemes.filter((p) => p.type === 'Réclamation client').length, 'réclamation', 'réclamations'), `${fiches(s, 'questionnaires').length} questionnaire(s) client traité(s)`, `${fiches(s, 'infos-client').length} information(s) envoyée(s) après un problème`] },
  { id: 'produits', titre: 'Façon de travailler et conformité des produits', question: 'Les produits et les règles sont-ils respectés ?', lien: 'r/analyses', faits: (s) => { const a = fiches(s, 'analyses'); return [`${a.length} analyse(s), dont ${a.filter((f) => etatAnalyse(f.valeurs)[0] === 'danger').length} non conforme(s)`, `${fiches(s, 'blocages').length} blocage(s) décidé(s)`, `${s.retraits.filter((r) => !r.exercice).length} retrait(s) réel(s), ${s.retraits.filter((r) => r.exercice).length} exercice(s)`]; } },
  { id: 'fournisseurs', titre: 'Fournisseurs', question: 'Pouvons-nous compter sur eux ?', lien: 'fournisseurs', faits: (s) => { const n = (x: string) => s.fournisseurs.filter((f) => statutFournisseur(f).statut === x).length; return [`${n('approuve')} approuvé(s), ${n('conditions')} sous conditions, ${n('bloque')} bloqué(s)`, ...enUsage(s).map((f) => { const e = evaluations(f, s).at(-1), a = avancement(f, s); return `${f.nom} : ${e ? `${e.score} % à l’évaluation` : 'pas encore évalué'}, dossier complet à ${a.pourcent} %`; })]; } },
  { id: 'actions', titre: 'Actions', question: 'Les actions avancent-elles et sont-elles efficaces ?', lien: 'qualite/actions', faits: (s) => { const a = s.problemes.flatMap((p) => p.actions), j = aujourdhui(); return [`${a.filter((x) => x.faite).length} action(s) faite(s) sur ${a.length}`, `${a.filter((x) => !x.faite && x.pour < j).length} en retard`, `${a.filter((x) => x.efficace === false).length} sans effet`]; } },
  { id: 'objectifs', titre: 'Engagement et objectifs', question: 'Notre engagement est-il toujours juste ? Les objectifs aussi ?', lien: 'r/objectifs', faits: (s) => { const r = registre('objectifs')!, f = fichesActuelles(r, s.fiches); return [`${f.filter((x) => r.etat!(x.valeurs, s)[0] === 'ok').length} objectif(s) atteint(s) sur ${f.length}`, ...f.filter((x) => r.etat!(x.valeurs, s)[0] !== 'ok').map((x) => `Pas atteint : ${x.valeurs.objectif}`)]; } },
  { id: 'culture', titre: 'Culture de sécurité', question: 'Chacun ose-t-il signaler un doute ?', lien: 'r/culture', faits: (s) => { const f = fichesActuelles(registre('culture')!, s.fiches)[0]; return f ? [`Dernière enquête : ${registre('culture')!.etat!(f.valeurs, s)[1]}, ${f.valeurs.reponses} réponses`] : ['Aucune enquête']; } },
  { id: 'avant', titre: 'Suites de la revue précédente', question: 'Avons-nous fait ce que nous avions décidé ?', lien: 'qualite/actions', faits: (s) => { const a = s.problemes.filter((p) => p.type === 'Décision de direction').flatMap((p) => p.actions); return [`${a.filter((x) => x.faite).length} décision(s) appliquée(s) sur ${a.length}`]; } },
  { id: 'changements', titre: 'Changements', question: 'Qu’est-ce qui change et peut nous affecter ?', lien: 'r/veille', faits: (s) => [`${fiches(s, 'veille').length} information(s) de veille étudiée(s)`, `${fiches(s, 'organisme').length} événement(s) avec une autorité ou l’organisme certificateur`] },
  { id: 'risques', titre: 'Maîtrise des risques', question: 'Nos études et nos contrôles suffisent-ils ?', lien: 'systeme/risques', faits: (s) => [`${s.etudes.filter((e) => { const d = s.diagrammes.find((x) => x.id === e.diagrammeId); return d && !etudeARevoir(d, e); }).length} étude(s) de risques à jour sur ${s.etudes.length}`, `${fiches(s, 'fraude').length} étude(s) de fraude, ${fiches(s, 'malveillance').length} dossier(s) malveillance`] },
  { id: 'moyens', titre: 'Moyens', question: 'De quoi l’équipe a-t-elle besoin ? Personnes, temps, argent, formation.', lien: 'r/moyens', faits: (s) => { const p = s.fiches.filter((f) => f.registre === 'programmes'); const m = s.equipe.flatMap((e) => p.map((x) => competence(s, e.id, x.id).etat)).filter((x) => x === 'manque' || x === 'perime').length; return [`${fiches(s, 'moyens').length} demande(s) de moyens étudiée(s)`, `${m} formation(s) manquante(s) ou dépassée(s)`]; } },
  { id: 'ameliorer', titre: 'Améliorer', question: 'Que recommandons-nous pour l’année qui vient ?', lien: 'r/objectifs', faits: () => ['À discuter pendant la réunion'] },
];

/** Tout ce qui attend quelqu'un, tiré des dossiers. */
export function toutAFaire(s: Etat, jour = aujourdhui()): Tache[] {
  const t = aFaire(s, jour);
  for (const r of registres()) for (const f of fichesActuelles(r, s.fiches)) {
    if (s.fournisseurs.some((x) => x.archive && x.id === f.valeurs.fournisseur) || s.produits.some((x) => x.archive && x.id === f.valeurs.produit)) continue;
    const nom = f.valeurs[r.sujet?.split('+')[0] ?? ''] ?? f.valeurs[r.champs[0].id] ?? ''; const lisibleNom = s.fournisseurs.find((x) => x.id === nom)?.nom ?? s.produits.find((x) => x.id === nom)?.nom ?? s.equipe.find((x) => x.id === nom)?.nom ?? s.clients.find((x) => x.id === nom)?.nom ?? nom;
    if (!f.signee) t.push({ date: f.creee, texte: `Signer : ${r.titre}, ${lisibleNom}`, detail: 'Fiche commencée', lien: `r/${r.id}/${f.id}`, qui: r.qui });
    else if (r.echeance && f.valeurs[r.echeance] && statutDate(f.valeurs[r.echeance], jour, 30) !== 'ok' && f.valeurs.decision !== 'Arrêter') t.push({ date: f.valeurs[r.echeance], texte: `${r.titre} : ${lisibleNom}`, detail: 'À refaire', lien: `r/${r.id}/${f.id}`, qui: r.qui });
  }
  for (const a of s.audits) if (!a.fait && statutDate(a.prevu, jour, 30) !== 'ok') t.push({ date: a.prevu, texte: `Faire : ${a.titre}`, detail: 'Un seul document, en plusieurs fois si besoin', lien: `audits/${a.id}`, qui: 'Qualité' });
  for (const p of s.equipe) for (const i of besoinsDe(s, p)) { const c = competence(s, p.id, i, jour); if (c.etat !== 'ok' && c.etat !== 'sans') t.push({ date: c.date ?? jour, texte: `Former ${p.nom} : ${s.fiches.find((f) => f.id === i)?.valeurs.titre}`, detail: c.etat === 'manque' ? 'Jamais faite' : 'À refaire', lien: 'equipe/formations', qui: 'Qualité' }); }
  for (const d of s.documents) { const v = enPreparation(d); if (v) t.push({ date: v.date, texte: `${v.etat === 'Brouillon' ? 'Finir' : 'Relire et approuver'} « ${d.titre} »`, detail: d.code, lien: `documents/${d.id}`, qui: d.responsable }); else if (nomsPerimes(d, s)) t.push({ date: jour, texte: `Mettre à jour les noms : « ${d.titre} »`, detail: 'Une personne ou une donnée a changé', lien: `documents/${d.id}`, qui: d.responsable }); }
  for (const d of s.documents) for (const p of aLire(d, s)) t.push({ date: enVigueur(d)!.approuveLe ?? jour, texte: `Lire « ${d.titre} »`, detail: p.nom, lien: `documents/${d.id}`, qui: p.role });
  for (const f of fiches(s, 'infos')) for (const p of s.equipe) if (listeDe(f.valeurs.pour).includes(p.id) && !listeDe(f.valeurs.lu).includes(p.id)) t.push({ date: f.valeurs.date || f.creee, texte: `Lire : ${f.valeurs.titre}`, detail: p.nom, lien: `r/infos/${f.id}`, qui: p.role });
  for (const f of enUsage(s)) { const a = avancement(f, s), m = a.total - a.bon; if (m) t.push({ date: jour, texte: `Compléter le dossier de ${f.nom}`, detail: `${m} pièce(s) à obtenir`, lien: `fournisseurs/${f.id}`, qui: 'Achats' }); if (f.decision.statut === 'approuve' && f.decision.date < dansNJours(-365) && !evaluations(f, s).length) t.push({ date: jour, texte: `Évaluer ${f.nom}`, detail: 'Jamais évalué', lien: `r/evaluations/nouveau/fournisseur=${f.id}`, qui: 'Achats' }); const d = decisionASuivre(f, s); if (d) t.push({ date: jour, texte: `Décider pour ${f.nom}`, detail: d, lien: `fournisseurs/${f.id}`, qui: 'Qualité' }); }
  for (const x of toutesDues(s)) t.push({ date: jour, texte: `Analyser : ${x.nom}`, detail: x.detail, lien: `r/plan/${x.id}`, qui: 'Qualité' });
  for (const x of aRevoir(s, jour)) t.push({ date: jour, ...x });
  if (!s.revues.some((r) => r.signee && r.date >= dansNJours(-335))) t.push({ date: jour, texte: 'Préparer la revue de direction', detail: 'Au moins une par an', lien: 'direction/revue', qui: 'Direction' });
  if (!s.retraits.some((r) => retraitComplet(r, s) && r.debut >= dansNJours(-335))) t.push({ date: jour, texte: 'Faire l’exercice de retrait', detail: 'Au moins un par an', lien: 'retrait', qui: 'Qualité' });
  return t.sort((a, b) => a.date.localeCompare(b.date));
}
