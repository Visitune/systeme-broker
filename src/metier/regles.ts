import type { Action, Affaire, Certificat, Danger, Diagramme, Etat, Etude, Fournisseur, Id, Jour, LigneSpec, Livraison, Lot, Preuve, Produit } from './types';

export function versJour(d: Date): Jour {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function dansNJours(n: number, base = new Date()): Jour {
  return versJour(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n));
}
export const aujourdhui = () => dansNJours(0);
export function lisible(j?: string): string {
  if (!j) return '';
  const [a, m, d] = j.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export type StatutDate = 'ok' | 'a-prevoir' | 'depasse';
export function statutDate(echeance: Jour, jour = aujourdhui(), avant = 60): StatutDate {
  if (echeance < jour) return 'depasse';
  const [a, m, d] = jour.split('-').map(Number);
  return echeance <= dansNJours(avant, new Date(a, m - 1, d)) ? 'a-prevoir' : 'ok';
}

export const certificatValable = (c: Certificat, jour = aujourdhui()) => c.reconnu && !c.suspendu && c.echeance >= jour;
export type StatutFournisseur = 'approuve' | 'conditions' | 'en-cours' | 'bloque';
/** Ce que la fiche affiche : la décision humaine, corrigée par la réalité des pièces. */
export function statutFournisseur(f: Fournisseur, jour = aujourdhui()): { statut: StatutFournisseur; raison: string } {
  if (f.decision.statut === 'bloque') return { statut: 'bloque', raison: f.decision.motif };
  if (f.decision.statut === 'en-cours') return { statut: 'en-cours', raison: f.decision.motif };
  if (f.certificats.some((c) => certificatValable(c, jour))) return { statut: 'approuve', raison: f.decision.motif };
  const c = [...f.certificats].sort((a, b) => b.echeance.localeCompare(a.echeance))[0];
  if (!c) return { statut: 'conditions', raison: "Pas de certificat : uniquement pour les produits et clients ayant donné leur accord écrit." };
  if (!c.reconnu) return { statut: 'conditions', raison: `${c.referentiel} n'est pas un certificat reconnu.` };
  if (c.suspendu) return { statut: 'conditions', raison: `Certificat suspendu ou retiré : ${c.suspendu}.` };
  return { statut: 'conditions', raison: `Certificat expiré le ${lisible(c.echeance)}.` };
}

/** Peut-on acheter ce produit à ce fournisseur, pour ce client ? */
export function peutFournir(f: Fournisseur, produitId: Id, clientId: Id, jour = aujourdhui()): { ok: boolean; raison: string } {
  const { statut, raison } = statutFournisseur(f, jour);
  if (statut === 'bloque') return { ok: false, raison: `Fournisseur bloqué. ${raison}` };
  if (statut === 'en-cours') return { ok: false, raison: `Dossier pas encore approuvé. ${raison}` };
  const valables = f.certificats.filter((x) => certificatValable(x, jour)); const c = valables.find((x) => x.couvre.includes(produitId));
  if (c)
    return { ok: true, raison: `${c.referentiel}, valable jusqu'au ${lisible(c.echeance)}, couvre ce produit.${c.verifie ? '' : ' Authenticité à vérifier.'}` };
  const accord = f.accords.find((a) => a.produitId === produitId && a.clientId === clientId && (!a.fin || a.fin >= jour));
  if (accord) return { ok: true, raison: `Accord écrit du client du ${lisible(accord.date)} valable ${accord.fin ? `jusqu'au ${lisible(accord.fin)}` : 'sans date de fin'}. ${accord.conditions || 'Contrôles renforcés'}.` };
  if (valables.length) return { ok: false, raison: 'Le certificat ne couvre pas ce produit. Il faut l’accord écrit du client.' };
  return { ok: false, raison: 'Pas de certificat valable. Il faut l’accord écrit du client pour ce produit.' };
}

/** Un appel noté ou un fichier : jamais un simple clic. */
export const prouve = (p?: Preuve) => !!(p && (p.fichier || p.note?.trim()));

/** Spécification valable pour ce client et ce fournisseur ; à défaut, la base commune du produit. */
export function specPour(p: Produit, clientId?: Id, fournisseurId?: Id): { version: number; spec: LigneSpec[]; propre: boolean } {
  const x = p.parClient?.find((y) => y.clientId === clientId && (!fournisseurId || y.fournisseurId === fournisseurId));
  return x ? { version: x.version, spec: x.spec, propre: true } : { version: p.versionSpec, spec: p.spec, propre: false };
}
export const versionMax = (p: Produit) => Math.max(p.versionSpec, ...(p.parClient ?? []).map((x) => x.version));
/** Points où le fournisseur n'a pas accepté la demande du client. */
export const ecartsSpec = (l: LigneSpec[]) => l.filter((x) => x.client.trim() && estEcart(x.client, x.fournisseur) && !x.accord);
/** Range le résultat d'une affaire validée : seule la spécification de ce client change. */
export function appliquerAffaire(p: Produit, a: Affaire, par: string, jour = aujourdhui()): number {
  const base = specPour(p, a.clientId, a.fournisseurId); const spec = structuredClone(base.spec);
  for (const l of a.lignes) {
    const y = spec.find((x) => x.id === l.id); const ecart = estEcart(l.demande, l.actuel);
    if (!y) { if (l.etat === 'accepte' || !ecart) spec.push({ id: l.id, libelle: l.libelle, client: l.demande, fournisseur: l.demande }); continue; }
    if (ecart && l.etat === 'accepte') { y.client = l.demande; y.fournisseur = l.demande; delete y.accord; }
    if (ecart && l.etat === 'derogation') { y.client = l.actuel; y.fournisseur = l.actuel; y.accord = l.preuve; }
  }
  const version = versionMax(p) + 1; const ancienne = { version: base.version, date: jour, par, motif: a.titre, spec: structuredClone(base.spec) };
  let x = (p.parClient ??= []).find((y) => y.clientId === a.clientId && y.fournisseurId === a.fournisseurId);
  if (!x) { x = { clientId: a.clientId, fournisseurId: a.fournisseurId, version, spec, anciennes: [] }; p.parClient.push(x); }
  x.anciennes.push(ancienne); x.version = version; x.spec = spec; return version;
}

const propre = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ');
export const estEcart = (a: string, b: string) => propre(a) !== propre(b);

export function resteAFaire(a: Affaire, fournisseurOk: boolean): string[] {
  const r: string[] = [];
  for (const f of a.faisabilite) if (!f.ok && f.non) r.push(`Réponse « non » : ${f.question} ${f.non}`);
  if (a.faisabilite.some((f) => !f.ok && !f.non)) r.push('Répondre à toutes les questions de faisabilité.');
  if (!fournisseurOk) r.push('Le fournisseur ne peut pas livrer ce produit pour ce client.');
  const n = (e: string) => a.lignes.filter((l) => estEcart(l.demande, l.actuel) && l.etat === e).length;
  if (n('a-transmettre')) r.push(`${n('a-transmettre')} demande(s) pas encore transmise(s) au fournisseur.`);
  if (n('transmis')) r.push(`${n('transmis')} demande(s) sans réponse du fournisseur.`);
  if (n('refuse')) r.push(`${n('refuse')} demande(s) refusée(s) : accord écrit du client nécessaire.`);
  const sans = a.lignes.filter((l) => estEcart(l.demande, l.actuel) && (l.etat === 'accepte' ? !prouve(l.preuve) : l.etat === 'derogation' && !l.preuve?.fichier)).length;
  if (sans) r.push(`${sans} réponse(s) sans preuve.`);
  for (const p of a.prestataires ?? []) if (!prouve(p.preuve)) r.push(`Le prestataire n’a pas confirmé : ${p.demande}`);
  return r;
}

export interface Bilan { achete: number; livre: number; sorti: number; stock: number; ecart: number; pourcent: number; compte: boolean }
/** Le stock suit les livraisons. L'écart vient du dernier comptage réel : sans comptage, on ne peut pas l'affirmer. */
export function bilan(lot: Lot, livraisons: Livraison[]): Bilan {
  const livre = livraisons.filter((l) => l.lot === lot.numero).reduce((s, l) => s + l.quantite, 0);
  const sorti = (lot.sorties ?? []).reduce((s, x) => s + x.quantite, 0); const c = lot.compte;
  const stock = c ? c.quantite - (livre - c.livre) - (sorti - c.sorti) : lot.achete - livre - sorti; const trouve = livre + sorti + stock;
  return { achete: lot.achete, livre, sorti, stock, ecart: lot.achete - trouve, pourcent: lot.achete ? Math.round((trouve / lot.achete) * 1000) / 10 : 0, compte: !!c || stock === 0 };
}
/** Clients livrés avec ce lot, quantités cumulées. */
export function clientsDuLot(lot: string, livraisons: Livraison[]): { clientId: Id; quantite: number; livraisons: Livraison[] }[] {
  const m = new Map<Id, Livraison[]>();
  for (const l of livraisons) if (l.lot === lot) m.set(l.clientId, [...(m.get(l.clientId) ?? []), l]);
  return [...m].map(([clientId, ls]) => ({ clientId, livraisons: ls, quantite: ls.reduce((s, l) => s + l.quantite, 0) }));
}

export const DELAI_VERIFICATION = 14;
/** L'efficacité se juge après un délai raisonnable, jamais le jour même. */
export function peutVerifier(a: Action, jour = aujourdhui()): boolean {
  return !!a.faite && !!a.verifierLe && a.efficace === undefined && jour >= a.verifierLe && jour > a.faite;
}

export type NiveauRisque = 'faible' | 'moyen' | 'eleve';
export function niveau(g: number, p: number): NiveauRisque {
  const s = g * p;
  return s >= 9 ? 'eleve' : s >= 4 ? 'moyen' : 'faible';
}

/** Risque qui reste quand la mesure fonctionne. */
export const niveauApres = (d: Danger): NiveauRisque => niveau(d.gravite, d.apres ?? d.probabilite);
export type ClasseMesure = 'Règles habituelles' | 'À classer' | 'À résoudre' | 'Traité à une étape suivante' | 'Mesure renforcée' | 'Point critique';
/** Trois questions, une réponse : à quel point faut-il surveiller cette étape ? */
export function classer(d: Danger): ClasseMesure {
  if (niveau(d.gravite, d.probabilite) === 'faible') return 'Règles habituelles';
  if (!d.mesure.trim()) return 'À résoudre';
  if (d.questions?.suite === undefined) return 'À classer';
  if (d.questions.suite) return 'Traité à une étape suivante';
  if (d.questions.mesurable === undefined) return 'À classer';
  return d.questions.mesurable ? 'Point critique' : 'Mesure renforcée';
}
/** Ce qui manque pour qu'un risque moyen ou élevé soit vraiment maîtrisé. */
export function manquesDanger(d: Danger): string[] {
  if (niveau(d.gravite, d.probabilite) === 'faible') return [];
  const c = classer(d); if (c === 'À résoudre') return ['une mesure'];
  return [...(!d.limite ? ['une limite'] : []), ...(!d.preuveLimite ? ['la preuve de la limite'] : []), ...(!d.surveillance ? ['la surveillance'] : []), ...(!d.siEcart ? ['la réaction si la limite est dépassée'] : []), ...(c === 'À classer' ? ['le classement de la mesure'] : [])];
}
export function etapesDe(d: Diagramme): Record<Id, string> {
  return Object.fromEntries(d.noeuds.filter((n) => n.type !== 'debut' && n.type !== 'decision').map((n) => [n.id, n.label]));
}
/** Compare le diagramme actuel à celui sur lequel l'étude a été validée. */
export function changementsDepuisValidation(d: Diagramme, e: Etude) {
  const avant = e.validee?.etapes ?? {};
  const apres = etapesDe(d);
  return {
    ajoutees: Object.keys(apres).filter((id) => !(id in avant)).map((id) => apres[id]),
    supprimees: Object.keys(avant).filter((id) => !(id in apres)).map((id) => avant[id]),
    renommees: Object.keys(apres).filter((id) => id in avant && avant[id] !== apres[id]).map((id) => `${avant[id]} → ${apres[id]}`),
  };
}
export function etudeARevoir(d: Diagramme, e: Etude): boolean {
  if (!e.validee) return true;
  // Au moins une revue par an, même sans changement.
  if (e.validee.date < dansNJours(-365)) return true;
  const c = changementsDepuisValidation(d, e);
  return c.ajoutees.length + c.supprimees.length + c.renommees.length > 0;
}

/** La revue annuelle peut se faire dans le mois qui précède l'échéance. */
export const etudeBientot = (e: Etude) => !!e.validee && e.validee.date < dansNJours(-335);

export interface Tache { date: Jour; texte: string; detail: string; lien: string; qui: string }
export function aFaire(s: Etat, jour = aujourdhui()): Tache[] {
  const t: Tache[] = [];
  for (const f of s.fournisseurs) {
    if (f.decision.statut === 'bloque' || f.archive) continue;
    for (const c of f.certificats) if (c.reconnu && statutDate(c.echeance, jour) !== 'ok' && !f.certificats.some((x) => x !== c && x.referentiel === c.referentiel && x.echeance > c.echeance))
      t.push({ date: c.echeance, texte: `Demander le nouveau certificat à ${f.nom}`, detail: c.referentiel, lien: `fournisseurs/${f.id}`, qui: 'Achats' });
    for (const a of f.accords) if (a.fin && statutDate(a.fin, jour) !== 'ok' && !f.accords.some((x) => x !== a && x.clientId === a.clientId && x.produitId === a.produitId && (x.fin ?? '9') > a.fin!)) t.push({ date: a.fin, texte: `Renouveler l’accord écrit pour ${f.nom}`, detail: s.clients.find((x) => x.id === a.clientId)?.nom ?? '', lien: `fournisseurs/${f.id}`, qui: 'Achats' });
  }
  for (const a of s.affaires) if (!a.validee && !a.refusee) t.push({ date: a.ouverte, texte: a.titre, detail: 'Affaire en cours', lien: `affaires/${a.id}`, qui: 'Achats' });
  for (const r of s.retraits) if (!r.fin) t.push({ date: r.debut.slice(0, 10), texte: `${r.exercice ? 'Finir l’exercice de retrait' : 'Retrait réel en cours'} : lot ${r.lot}`, detail: r.motif, lien: `retrait/${r.id}`, qui: 'Qualité' });
  for (const p of s.problemes) if (!p.clos && !p.actions.length && p.type !== 'Décision de direction') t.push({ date: p.date, texte: `Traiter : ${p.titre}`, detail: 'Pas encore d’action', lien: `qualite/${p.id}`, qui: 'Qualité' });
  for (const p of s.problemes) for (const a of p.actions) {
    if (!a.faite) t.push({ date: a.pour, texte: a.texte, detail: p.titre, lien: `qualite/${p.id}`, qui: a.qui });
    else if (a.verifierLe && a.efficace === undefined) t.push({ date: a.verifierLe, texte: `Vérifier le résultat : ${a.texte}`, detail: p.titre, lien: `qualite/${p.id}`, qui: a.qui });
  }
  for (const e of s.etudes) {
    const d = s.diagrammes.find((x) => x.id === e.diagrammeId);
    if (d && (etudeARevoir(d, e) || etudeBientot(e))) t.push({ date: etudeARevoir(d, e) || !e.validee ? jour : ((x) => dansNJours(365, new Date(x[0], x[1] - 1, x[2])))(e.validee.date.split('-').map(Number)), texte: `Revoir les risques : ${d.nom}`, detail: !e.validee ? 'Étude pas encore validée' : Object.values(changementsDepuisValidation(d, e)).some((x) => Array.isArray(x) && x.length) ? 'Le diagramme a changé' : 'Une revue par an, même sans changement', lien: 'systeme/risques', qui: 'Qualité' });
  }
  for (const d of s.documents) if (d.versions.some((v) => v.etat === 'En vigueur') && statutDate(d.revue, jour, 30) !== 'ok') t.push({ date: d.revue, texte: `Relire « ${d.titre} »`, detail: d.code, lien: `documents/${d.id}`, qui: d.responsable });
  return t.sort((a, b) => a.date.localeCompare(b.date));
}

/** Retire les noms des clients d'un texte destiné au fournisseur (et inversement). */
export function masquer(texte: string, noms: string[], par: string): string {
  return noms.reduce((t, n) => t.split(n).join(par), texte);
}

/** Alignement automatique : une rangée par niveau, sans boucle infinie si le schéma se referme. */
export function aligner(d: Diagramme): Diagramme {
  const rang: Record<Id, number> = Object.fromEntries(d.noeuds.map((n) => [n.id, 0]));
  for (let i = 0; i < d.noeuds.length; i++) {
    let bouge = false;
    for (const l of d.liens) {
      const v = Math.min(rang[l.source] + 1, d.noeuds.length - 1);
      if (l.source !== l.target && rang[l.target] < v) { rang[l.target] = v; bouge = true; }
    }
    if (!bouge) break;
  }
  const niveaux = [...new Set(Object.values(rang))].sort((a, b) => a - b);
  const noeuds = d.noeuds.map((n) => {
      const freres = d.noeuds.filter((m) => rang[m.id] === rang[n.id]).sort((a, b) => a.x - b.x);
      return { ...n, x: (freres.indexOf(n) - (freres.length - 1) / 2) * 250, y: niveaux.indexOf(rang[n.id]) * 125 };
    });
  // Les flèches repartent des bons côtés : par le bas en ligne droite, par la gauche ou la droite pour une question.
  const liens = d.liens.map((l) => {
    const a = noeuds.find((n) => n.id === l.source), b = noeuds.find((n) => n.id === l.target);
    if (!a || !b || b.y <= a.y) return l;
    return { ...l, sortie: a.type !== 'decision' || a.x === b.x ? 'b' : b.x > a.x ? 'r' : 'l', entree: 't' };
  });
  return { ...d, noeuds, liens };
}
