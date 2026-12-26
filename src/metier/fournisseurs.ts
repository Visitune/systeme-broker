import { horsUE, simple } from './listes';
import { aujourdhui, certificatValable, dansNJours, lisible, statutDate, statutFournisseur } from './regles';
import { etatAnalyse, registre, scoreNotes } from './registres';
import type { Certificat, Etat, Fiche, Fournisseur, Jour, Piece, ReglePiece } from './types';

export type StatutPiece = 'ok' | 'a-verifier' | 'a-renouveler' | 'demandee' | 'manquante' | 'expiree' | 'refusee' | 'sans-objet';
export function statutPiece(p: Piece, jour = aujourdhui()): StatutPiece {
  if (p.sansObjet) return 'sans-objet';
  if (!p.date) return p.demandee ? 'demandee' : 'manquante';
  if (p.avis && !p.avis.ok) return 'refusee';
  if (p.expire && p.expire < jour) return 'expiree';
  if (p.expire && statutDate(p.expire, jour) === 'a-prevoir') return 'a-renouveler';
  return p.avis ? 'ok' : 'a-verifier';
}
export const PIECE_VALABLE: StatutPiece[] = ['ok', 'a-verifier', 'a-renouveler', 'sans-objet'];

const risque = (f: Fournisseur, mot: string) => f.risques.find((r) => simple(r.nom).includes(mot))?.niveau;
/** Cette règle concerne-t-elle ce fournisseur ? */
export function regleUtile(r: ReglePiece, f: Fournisseur, s: Etat): boolean {
  if (!r.types.includes(f.type)) return false;
  const ps = s.produits.filter((p) => f.produits.includes(p.id));
  if (r.secteur && !ps.some((p) => (p.secteur ?? 'Aliment') === r.secteur)) return false;
  switch (r.si) {
    case 'toujours': return true;
    case 'responsabilite': return ps.some((p) => p.responsabilite === 'complete');
    case 'sans-certificat': return !f.certificats.some((c) => certificatValable(c));
    case 'risque-eleve': return f.risques.some((x) => x.niveau === 'Élevé');
    case 'fraude': return ['Moyen', 'Élevé'].includes(risque(f, 'fraude') ?? '');
    case 'hors-ue': return horsUE(f.pays);
  }
}
/** Pièces du dossier, plus celles que les règles demandent et que personne n'a encore ajoutées. */
export function piecesDe(f: Fournisseur, s: Etat): Piece[] {
  const deja = new Set(f.pieces.map((p) => simple(p.nom)));
  return [...f.pieces, ...s.reglesPieces.filter((r) => r.nom.trim() && !deja.has(simple(r.nom)) && regleUtile(r, f, s)).map((r): Piece => ({ nom: r.nom, pourquoi: r.pourquoi }))];
}
export const regleDe = (s: Etat, nom: string) => s.reglesPieces.find((r) => simple(r.nom) === simple(nom));
export function plusMois(j: Jour, n: number): Jour { const [a, m, d] = j.split('-').map(Number); const fin = new Date(a, m + n, 0).getDate(); return dansNJours(0, new Date(a, m - 1 + n, Math.min(d, fin))); }
/** Modifie une pièce, en l'ajoutant au dossier si elle ne venait que des règles. */
export function surPiece(f: Fournisseur, s: Etat, nom: string, g: (p: Piece) => void) {
  let p = f.pieces.find((x) => simple(x.nom) === simple(nom));
  if (!p) { p = { nom, pourquoi: regleDe(s, nom)?.pourquoi ?? '' }; f.pieces.push(p); }
  g(p);
}
/** Range une pièce reçue. La précédente reste dans l'historique ; il faut la vérifier à nouveau. */
export function recevoir(f: Fournisseur, s: Etat, nom: string, fichier: string, jour = aujourdhui(), expire?: Jour) {
  surPiece(f, s, nom, (p) => {
    if (p.date) (p.anciennes ??= []).push({ date: p.date, fichier: p.fichier, expire: p.expire });
    const mois = regleDe(s, nom)?.mois;
    Object.assign(p, { date: jour, fichier, expire: expire || (mois ? plusMois(jour, mois) : undefined) }); delete p.avis; delete p.sansObjet; delete p.demandee;
  });
}
export function avancement(f: Fournisseur, s: Etat) {
  const l = piecesDe(f, s).filter((p) => !p.sansObjet).map((p) => statutPiece(p)); const bon = l.filter((x) => PIECE_VALABLE.includes(x)).length;
  return { total: l.length, bon, pourcent: l.length ? Math.round((bon / l.length) * 100) : 100 };
}
export const actifs = (s: Etat) => s.fournisseurs.filter((f) => !f.archive);
export const enUsage = (s: Etat) => actifs(s).filter((f) => f.decision.statut !== 'bloque');
/** Ce qu'il faut demander à ce fournisseur aujourd'hui. */
export function aDemander(f: Fournisseur, s: Etat) {
  return {
    pieces: piecesDe(f, s).filter((p) => !p.sansObjet && (!PIECE_VALABLE.includes(statutPiece(p)) || statutPiece(p) === 'a-renouveler')),
    certificats: f.certificats.filter((c) => c.reconnu && statutDate(c.echeance, undefined, 90) !== 'ok' && !f.certificats.some((x) => x !== c && x.referentiel === c.referentiel && x.echeance > c.echeance)),
    urgence: !f.contact.urgence,
  };
}
export function messageDemande(f: Fournisseur, s: Etat, langue: 'fr' | 'en', reponse: Jour): { objet: string; texte: string } {
  const d = aDemander(f, s); const en = langue === 'en'; const qui = s.equipe.find((p) => p.nom === s.moi);
  const lignes = [
    ...d.certificats.map((c) => en ? `- New ${c.referentiel} certificate (current one ends ${c.echeance})` : `- Nouveau certificat ${c.referentiel} (l'actuel se termine le ${lisible(c.echeance)})`),
    ...d.pieces.map((p) => { const st = statutPiece(p); const nom = en ? regleDe(s, p.nom)?.en || p.nom : p.nom; const plus = st === 'refusee' ? (en ? ` (to be corrected: ${p.avis!.note})` : ` (à corriger : ${p.avis!.note})`) : st === 'expiree' || st === 'a-renouveler' ? (en ? ' (updated version)' : ' (version à jour)') : ''; return `- ${nom}${plus}`; }),
    ...(d.urgence ? [en ? '- Emergency phone number, nights and weekends' : "- Numéro d'urgence, nuit et week-end"] : []),
  ];
  const j = en ? reponse : lisible(reponse);
  return en
    ? { objet: `Documents needed: ${f.nom}`, texte: `Hello ${f.contact.nom},\n\nTo keep your supplier file up to date, please send us:\n${lignes.join('\n')}\n\nPlease reply by ${j}. If a document does not apply to you, tell us why.\nWithout these documents we may have to stop orders.\n\nThank you,\n${s.moi}, ${s.societe}${qui?.tel ? `\n${qui.tel}` : ''}` }
    : { objet: `Documents à envoyer : ${f.nom}`, texte: `Bonjour ${f.contact.nom},\n\nPour tenir votre dossier à jour, merci de nous envoyer :\n${lignes.join('\n')}\n\nMerci de répondre avant le ${j}. Si un document ne vous concerne pas, dites-nous pourquoi.\nSans ces documents, nous pourrions devoir suspendre les commandes.\n\nCordialement,\n${s.moi}, ${s.societe}${qui?.tel ? `\n${qui.tel}` : ''}` };
}
/** Relie un fichier à la pièce dont le nom lui ressemble le plus. */
export function devinerPiece(fichier: string, noms: string[]): string {
  const mots = (t: string) => simple(t).replace(/\.[a-z0-9]+$/, '').split(/[^a-z0-9]+/).filter((m) => m.length > 3); const f = mots(fichier);
  const l = noms.map((n) => ({ n, x: mots(n).filter((m) => f.some((y) => y.startsWith(m.slice(0, 6)) || m.startsWith(y.slice(0, 6)))).length })).sort((a, b) => b.x - a.x);
  return l[0]?.x && l[0].x > (l[1]?.x ?? 0) ? l[0].n : '';
}

// ---- Risques
const RANG = { Faible: 1, Moyen: 2, Élevé: 3 };
export type NiveauMot = keyof typeof RANG;
export const pire = (l: NiveauMot[]): NiveauMot | null => l.length ? l.reduce((a, b) => RANG[b] > RANG[a] ? b : a) : null;
export const risqueGlobal = (f: Fournisseur) => pire(f.risques.map((r) => r.niveau));
const signees = (s: Etat, r: string) => s.fiches.filter((x) => x.registre === r && x.signee);
const recente = (l: Fiche[]) => [...l].sort((a, b) => (b.valeurs.date ?? '').localeCompare(a.valeurs.date ?? ''))[0];
/** Ce que les autres dossiers disent déjà d'un risque : aide à choisir le niveau. */
export function indices(f: Fournisseur, s: Etat, nom: string): string[] {
  const n = simple(nom); const r: string[] = [];
  if (n.includes('fraude')) for (const x of signees(s, 'fraude')) if (x.valeurs.fournisseur === f.id) r.push(`${x.valeurs.sujet} : ${registre('fraude')!.etat!(x.valeurs, s)[1]}`);
  if (n.includes('malveillance')) { const x = recente(signees(s, 'malveillance').filter((y) => y.valeurs.fournisseur === f.id)); r.push(x ? `Dossier vu le ${lisible(x.valeurs.date)} : ${x.valeurs.avis.toLowerCase()}` : 'Aucun dossier malveillance'); }
  if (n.includes('origine')) { for (const x of signees(s, 'origines')) if (simple(x.valeurs.zone).includes(simple(f.pays))) r.push(`${x.valeurs.zone} : ${x.valeurs.niveau.toLowerCase()}`); if (horsUE(f.pays)) r.push('Hors de l’Union européenne'); }
  if (n.includes('securite') || n.includes('temperature')) { const fa = faits(f, s); r.push(`${fa.mauvaises} mauvaise(s) analyse(s) et ${fa.problemes} problème(s) en un an`); if (f.type === 'Fabricant' && !f.certificats.some((c) => certificatValable(c))) r.push('Pas de certificat valable'); }
  return r;
}

// ---- Évaluation
/** Faits des douze derniers mois. */
export function faits(f: Fournisseur, s: Etat) {
  const depuis = dansNJours(-365); const lots = s.lots.filter((l) => l.fournisseurId === f.id).map((l) => l.numero);
  const livs = s.livraisons.filter((l) => l.date >= depuis && (f.type === 'Fabricant' ? lots.includes(l.lot) : l.transporteurId === f.id));
  const an = signees(s, 'analyses').filter((x) => lots.includes(x.valeurs.lot) && x.valeurs.recu >= depuis); const transports = signees(s, 'transports').filter((x) => x.valeurs.fournisseur === f.id && x.valeurs.date >= depuis);
  const fiches = new Set(s.fiches.filter((x) => x.valeurs.fournisseur === f.id || lots.includes(x.valeurs.lot)).map((x) => x.id));
  const pbs = s.problemes.filter((p) => p.date >= depuis && p.type !== 'Exercice' && (livs.some((l) => l.id === p.livraisonId) || (!!p.origine && fiches.has(p.origine))));
  return { lots: lots.length, livraisons: livs.length, analyses: an.length, mauvaises: an.filter((x) => etatAnalyse(x.valeurs)[0] === 'danger').length, proches: an.filter((x) => etatAnalyse(x.valeurs)[0] === 'attention').length, transports: transports.length, transportsMauvais: transports.filter((x) => registre('transports')!.etat!(x.valeurs, s)[0] === 'danger').length, problemes: pbs.length };
}
/** Notes conseillées d'après les faits. Une personne décide. */
export function proposerNotes(f: Fournisseur, s: Etat): { id: string; note: string; raison: string }[] {
  const x = faits(f, s); const r: { id: string; note: string; raison: string }[] = []; const m = (id: string, n: number, raison: string) => r.push({ id, note: String(n), raison });
  const c = f.certificats.filter((y) => certificatValable(y));
  m('audits', c.some((y) => y.verifie) ? 4 : c.length ? 3 : f.accords.some((a) => !a.fin || a.fin >= aujourdhui()) ? 2 : 1, c.length ? `${c[0].referentiel} valable${c.some((y) => y.verifie) ? ' et vérifié' : ', pas encore vérifié'}` : 'Pas de certificat valable');
  const n = f.type === 'Fabricant' ? x.analyses : x.transports, mauvais = f.type === 'Fabricant' ? x.mauvaises : x.transportsMauvais;
  if (n) m('analyses', mauvais ? (mauvais / n > 0.2 ? 1 : 2) : x.proches && f.type === 'Fabricant' ? 3 : 4, `${n} contrôle(s), ${mauvais} mauvais${x.proches && f.type === 'Fabricant' ? `, ${x.proches} proche(s) de la limite` : ''}`);
  if (x.livraisons) { const t = x.problemes / x.livraisons; m('fiabilite', !t ? 4 : t <= 0.05 ? 3 : t <= 0.2 ? 2 : 1, `${x.problemes} problème(s) pour ${x.livraisons} livraison(s)`); }
  const a = avancement(f, s); m('documents', a.pourcent >= 95 ? 4 : a.pourcent >= 80 ? 3 : a.pourcent >= 50 ? 2 : 1, `${a.bon} pièce(s) valable(s) sur ${a.total}`);
  return r;
}
export function evaluations(f: Fournisseur, s: Etat) { return signees(s, 'evaluations').filter((x) => x.valeurs.fournisseur === f.id).map((x) => ({ id: x.id, date: x.valeurs.date, score: scoreNotes(x.valeurs, x.champs), decision: x.valeurs.decision })).sort((a, b) => a.date.localeCompare(b.date)); }
/** La dernière évaluation demande plus de sévérité que la décision en cours. */
export function decisionASuivre(f: Fournisseur, s: Etat): string | null {
  const e = evaluations(f, s).at(-1); if (!e || e.date < f.decision.date || f.decision.statut === 'bloque') return null;
  return e.decision === 'Arrêter' ? `L’évaluation du ${lisible(e.date)} demande d’arrêter.` : null;
}
export const rythmeEvaluation = (f: Fournisseur) => risqueGlobal(f) === 'Élevé' ? 6 : 12;
export interface LigneCertificat { f: Fournisseur; c: Certificat }
export const tousCertificats = (s: Etat): LigneCertificat[] => enUsage(s).flatMap((f) => f.certificats.map((c) => ({ f, c }))).sort((a, b) => a.c.echeance.localeCompare(b.c.echeance));
export function chiffres(s: Etat) {
  const l = actifs(s); const st = (x: string) => l.filter((f) => statutFournisseur(f).statut === x).length; const u = enUsage(s); const a = u.map((f) => avancement(f, s));
  return { total: l.length, approuve: st('approuve'), conditions: st('conditions'), encours: st('en-cours'), bloque: st('bloque'), aRenouveler: tousCertificats(s).filter(({ f, c }) => aDemander(f, s).certificats.includes(c)).length, manquantes: a.reduce((t, x) => t + x.total - x.bon, 0), pieces: a.reduce((t, x) => t + x.total, 0), sansEvaluation: u.filter((f) => { const e = evaluations(f, s).at(-1); return !e || plusMois(e.date, 12) < aujourdhui(); }).length };
}
