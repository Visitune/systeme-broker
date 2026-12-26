/** Ce qui se passe quand… : une chose en entraîne une autre. Le système prépare, une personne valide. */
import { simple } from './listes';
import { aujourdhui, bilan, clientsDuLot, dansNJours, ecartsSpec, lisible, peutFournir, prouve, specPour, statutFournisseur, certificatValable } from './regles';
import { fichesActuelles, nombre, registre } from './registres';
import type { Client, DemandeAnalyse, Etat, Fiche, Fournisseur, Id, Jour, Probleme, Retrait } from './types';

const signees = (s: Etat, r: string) => s.fiches.filter((f) => f.registre === r && f.signee);
export const nouvelId = () => crypto.getRandomValues(new Uint32Array(2)).reduce((t, x) => t + x.toString(36), '');

// ---- Qui peut décider ?
/** La personne tient l'un de ces rôles, ou remplace quelqu'un qui le tient. */
export function habilite(s: Etat, nomOuId: string | undefined, roles = ['Qualité', 'Direction']): boolean {
  const tient = (p: Etat['equipe'][number]) => [p.role, ...(p.autresRoles ?? [])].some((r) => roles.includes(r)); const p = s.equipe.find((x) => x.nom === nomOuId || x.id === nomOuId);
  return !!p && (tient(p) || s.equipe.some((x) => tient(x) && x.suppleant === p.nom));
}

// ---- Blocage des lots
/** Libre seulement si la dernière décision signée libère le lot. Détruire, renvoyer ou trier ne le rend pas livrable. */
export function blocageDe(s: Etat, lot: string): { bloque: boolean; raison: string; fiche?: Id } {
  const l = s.fiches.filter((f) => f.registre === 'blocages' && f.valeurs.lot === lot); const ouvert = l.find((f) => !f.signee || !f.valeurs.fin);
  if (ouvert) return { bloque: true, raison: `Ce lot est bloqué : ${ouvert.valeurs.motif || 'décision attendue'}`, fiche: ouvert.id };
  const d = l.map((f, i) => ({ f, i })).sort((a, b) => a.f.valeurs.fin.localeCompare(b.f.valeurs.fin) || a.i - b.i).at(-1)?.f;
  return d && !/^Libérer/.test(d.valeurs.decision) ? { bloque: true, raison: `Ce lot reste bloqué. Dernière décision : ${d.valeurs.decision.toLowerCase()}. Pour livrer le reste, signez une libération.`, fiche: d.id } : { bloque: false, raison: '' };
}

// ---- Analyses demandées par les clients
export const memeAnalyse = (a: string, b: string) => { const x = simple(a ?? ''), y = simple(b ?? ''); return !!x && !!y && (x.startsWith(y) || y.startsWith(x)); };
/** « 0,8 % maximum » donne 0,8 et « % ». Rien si le texte n'est pas une limite chiffrée. */
export function lireLimite(t = ''): { n: number; unite: string } | null {
  const m = simple(t).replace(/maximum|maxi|max|au plus|<=?|≤/g, ' ').trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/); return m ? { n: nombre(m[1]), unite: m[2].replace(/\s+/g, ' ').trim() } : null;
}
export interface SuiviDemande { client: Client; d: DemandeAnalyse; plan?: Fiche; probleme: string }
/** Chaque analyse exigée doit avoir une ligne au plan, au moins aussi stricte. */
export function demandesClients(s: Etat): SuiviDemande[] {
  const plans = signees(s, 'plan');
  return s.clients.filter((c) => !c.archive).flatMap((client) => (client.analyses ?? []).filter((d) => !s.produits.find((p) => p.id === d.produitId)?.archive).map((d): SuiviDemande => {
    const l = plans.filter((f) => f.valeurs.produit === d.produitId && memeAnalyse(f.valeurs.parametre, d.parametre)); const plan = l.find((f) => f.valeurs.client === client.id) ?? l[0];
    if (!plan) return { client, d, probleme: 'Pas dans le plan de contrôle' };
    const a = lireLimite(d.limite), b = lireLimite(plan.valeurs.limite); const qa = nombre(d.quantite), qb = nombre(plan.valeurs.quantite);
    const probleme = a && b && a.unite === b.unite && b.n > a.n ? `Limite du plan trop haute : ${plan.valeurs.limite}` : a && b ? '' : simple(d.limite) !== simple(plan.valeurs.limite) ? 'Limites à comparer par une personne' : '';
    return { client, d, plan, probleme: probleme || (qa > 0 && !(qb <= qa) ? `Rythme du plan trop lent : prévoir toutes les ${qa} unités` : '') };
  }));
}

// ---- Livrer et acheter
export interface Avis { interdit: string[]; exception: string[] }
/** Fournisseur sans dossier approuvé : on n'achète pas, sauf exception signée. */
export function peutAcheter(s: Etat, fournisseurId: Id, produitId: Id): Avis {
  const f = s.fournisseurs.find((x) => x.id === fournisseurId); if (!f) return { interdit: ['Choisir un fournisseur.'], exception: [] }; const st = statutFournisseur(f).statut;
  if (!f.produits.includes(produitId)) return { interdit: ['Ce fournisseur ne fournit pas ce produit. Ajoutez-le dans son dossier.'], exception: [] };
  return { interdit: [], exception: st === 'bloque' ? [`${f.nom} est bloqué.`] : st === 'en-cours' ? [`Le dossier de ${f.nom} n’est pas encore approuvé.`] : [] };
}
export function peutLivrer(s: Etat, x: { lot: string; clientId: Id; quantite: number; transporteurId: Id; date: Jour; sauf?: Id }): Avis {
  const lot = s.lots.find((l) => l.numero === x.lot); const c = s.clients.find((y) => y.id === x.clientId); if (!lot || !c) return { interdit: ['Choisir un lot et un client.'], exception: [] };
  const interdit: string[] = [], exception: string[] = []; const b = blocageDe(s, lot.numero); if (b.bloque) interdit.push(b.raison);
  if (s.retraits.some((r) => !r.exercice && !r.fin && r.lot === lot.numero)) interdit.push('Un retrait de ce lot est en cours.');
  const reste = bilan(lot, s.livraisons.filter((l) => l.id !== x.sauf)).stock; if (x.quantite > reste) interdit.push(`Il reste ${Math.max(0, reste)} en stock pour ce lot.`);
  const f = s.fournisseurs.find((y) => y.id === lot.fournisseurId)!, p = s.produits.find((y) => y.id === lot.produitId)!, t = s.fournisseurs.find((y) => y.id === x.transporteurId);
  const droit = peutFournir(f, p.id, c.id, x.date); if (!droit.ok) exception.push(droit.raison);
  if (t) { const st = statutFournisseur(t); if (st.statut === 'bloque' || st.statut === 'en-cours') exception.push(`${t.nom} n’est pas approuvé.`); else if (!prestataireCouvert(t, s)) exception.push(`${t.nom} n’a ni certificat valable, ni contrat signé.`); }
  const e = ecartsSpec(specPour(p, c.id, f.id).spec); if (e.length) exception.push(`Le fournisseur n’a pas accepté toute la demande : ${e.map((y) => y.libelle).join(', ')}.`);
  if (lot.limite && lot.limite < x.date) exception.push(`La date limite du lot est passée (${lisible(lot.limite)}).`);
  exception.push(...analysesRefusees(s, lot.numero, c.id)); return { interdit, exception };
}
/** Analyses exigées par ce client : résultat absent, mauvais, ou au-dessus de sa propre limite. */
export function analysesRefusees(s: Etat, numero: string, clientId: Id): string[] {
  const lot = s.lots.find((l) => l.numero === numero); const c = s.clients.find((y) => y.id === clientId); if (!lot || !c) return [];
  const an = s.fiches.filter((f) => f.registre === 'analyses' && f.valeurs.lot === numero && f.signee); const r: string[] = [];
  const dernieres = new Map<string, Fiche>(); for (const f of an) { const k = simple(f.valeurs.parametre), a = dernieres.get(k); if (!a || f.valeurs.recu >= a.valeurs.recu) dernieres.set(k, f); }
  for (const f of dernieres.values()) if (f.valeurs.conforme === 'Non') r.push(`Analyse non conforme : ${f.valeurs.parametre}.`);
  for (const d of (c.analyses ?? []).filter((y) => y.produitId === lot.produitId)) {
    const f = [...dernieres.values()].find((y) => memeAnalyse(y.valeurs.parametre, d.parametre)); if (!f) { if (/chaque lot/i.test(d.rythme)) r.push(`Analyse exigée par ce client, sans résultat : ${d.parametre}.`); continue; }
    const l = lireLimite(d.limite), v = nombre(f.valeurs.valeur); if (l && f.valeurs.conforme !== 'Non' && v > l.n && (!f.valeurs.unite || simple(f.valeurs.unite) === l.unite)) r.push(`${d.parametre} : ${f.valeurs.valeur} dépasse la limite de ce client (${d.limite}).`);
  }
  return r;
}
/** Transporteur ou entrepôt : un certificat valable, ou un contrat signé qui prévoit aussi la malveillance. */
export function prestataireCouvert(f: Fournisseur, s: Etat): boolean {
  return f.certificats.some((c) => certificatValable(c)) || signees(s, 'contrats').some((x) => x.valeurs.fournisseur === f.id && x.valeurs.malveillance !== 'Non');
}

// ---- Suites d'un produit douteux
export interface Suite { clientId: Id; nom: string; etat: 'a-faire' | 'prepare' | 'fait'; fiche?: Id }
export function suitesLot(s: Etat, numero: string, depuis: Jour): Suite[] {
  const lot = s.lots.find((l) => l.numero === numero); if (!lot) return [];
  return clientsDuLot(numero, s.livraisons).map(({ clientId }) => { const f = s.fiches.filter((x) => x.registre === 'infos-client' && x.valeurs.client === clientId && x.valeurs.produit === lot.produitId && x.creee >= depuis && (!x.valeurs.lot || x.valeurs.lot === numero)).sort((a, b) => Number(!!b.signee) - Number(!!a.signee))[0]; return { clientId, nom: s.clients.find((c) => c.id === clientId)?.nom ?? '', etat: !f ? 'a-faire' : f.signee ? 'fait' : 'prepare', fiche: f?.id }; });
}
const fiche = (s: Etat, reg: string, valeurs: Record<string, string>): Id => { const id = nouvelId(); s.fiches.push({ id, registre: reg, valeurs, creee: aujourdhui(), par: s.moi, corrections: [] }); return id; };
export function preparerBlocage(s: Etat, lot: string, motif: string): Id { const b = blocageDe(s, lot); if (b.bloque && b.fiche) return b.fiche; const n = s.lots.find((l) => l.numero === lot); return fiche(s, 'blocages', { lot, motif, date: aujourdhui(), quantite: n ? `${bilan(n, s.livraisons).stock} en stock` : '' }); }
export function preparerInfos(s: Etat, lot: string, motif: string, origine: string, depuis: Jour): Id[] {
  const l = s.lots.find((x) => x.numero === lot)!; return suitesLot(s, lot, depuis).filter((x) => x.etat === 'a-faire').map((x) => fiche(s, 'infos-client', { client: x.clientId, produit: l.produitId, lot, motif, origine, connu: aujourdhui() }));
}

// ---- Retrait
export function lancerRetrait(s: Etat, lot: string, motif: string, exercice: boolean, numero: string): Retrait {
  const r: Retrait = { id: nouvelId(), lot, exercice, motif, debut: new Date().toISOString(), par: s.moi, etapes: s.etapesRetrait.filter((x) => x.trim()).map((texte) => ({ texte })), retrouve: {}, appels: {} };
  if (!exercice) {
    const l = s.lots.find((x) => x.numero === lot)!; r.fiches = [preparerBlocage(s, lot, motif), ...preparerInfos(s, lot, motif, 'Nous-mêmes', aujourdhui()), fiche(s, 'organisme', { type: 'Rappel ou retrait', detail: `Lot ${lot} : ${motif}`, date: aujourdhui() })]; r.problemeId = numero;
    s.problemes.unshift({ id: numero, type: 'Produit non conforme', date: aujourdhui(), titre: `Retrait du lot ${lot} : ${motif}`, gravite: 'Santé', lot, fournisseurId: l.fournisseurId, categorie: 'Autre', description: 'Ouvert au lancement du retrait.', causes: [], actions: [], origine: r.id, journal: [{ date: aujourdhui(), qui: s.moi, texte: 'Retrait lancé.' }] });
  }
  s.retraits.push(r); return r;
}
/** Ce qui manque avant de clore : un exercice vide ne prouve rien. */
export function resteRetrait(r: Retrait, s: Etat): string[] {
  const m: string[] = []; const e = r.etapes.filter((x) => !x.faite && !x.sans).length; if (e) m.push(`${e} étape(s) à faire, ou à justifier`);
  const c = clientsDuLot(r.lot, s.livraisons).filter((x) => r.retrouve[x.clientId] === undefined).length; if (c) m.push(`la quantité retrouvée chez ${c} client(s), même si c’est zéro`);
  if (!r.conclusion?.trim()) m.push('la conclusion'); if (!r.ameliorer?.trim()) m.push('ce qu’il faut améliorer'); return m;
}
export const retraitComplet = (r: Retrait, s: Etat) => !!r.fin && !resteRetrait(r, s).length;

// ---- Problèmes
export const CATEGORIES = ['Étiquette', 'Corps étranger', 'Goût ou aspect', 'Emballage abîmé', 'Quantité ou délai', 'Température', 'Analyse', 'Document', 'Autre'];
export function dossierProbleme(p: Probleme, s: Etat) {
  const liv = s.livraisons.find((l) => l.id === p.livraisonId); const lot = s.lots.find((l) => l.numero === (liv?.lot ?? p.lot)); const f = s.fournisseurs.find((x) => x.id === (p.fournisseurId ?? lot?.fournisseurId)); return { liv, lot, f };
}
/** Même produit et même genre de défaut, sur douze mois. */
export function repetitions(p: Probleme, s: Etat): Probleme[] {
  const prod = dossierProbleme(p, s).lot?.produitId; if (!prod) return []; const depuis = dansNJours(-365);
  return s.problemes.filter((x) => x.id !== p.id && x.type === p.type && x.date >= depuis && dossierProbleme(x, s).lot?.produitId === prod && (p.categorie && x.categorie ? p.categorie === x.categorie : simple(x.titre) === simple(p.titre)));
}
const INTERNES: Probleme['type'][] = ['Décision de direction', 'Objectif manqué', 'Exercice'];
/** Ce qui manque avant de terminer un problème. */
export function resteProbleme(p: Probleme, s: Etat): string[] {
  const m: string[] = []; const { lot, f } = dossierProbleme(p, s); const rec = p.type === 'Réclamation client'; const infondee = rec && p.jugement?.fondee === false;
  if (rec && !p.jugement) m.push('dire si la réclamation est fondée'); if (rec && !prouve(p.reponse)) m.push('noter la réponse au client');
  if (!infondee) {
    if (!INTERNES.includes(p.type) && !p.causes.length) m.push('trouver la cause'); if (!p.actions.length) m.push('décider d’une action');
    else { if (p.actions.some((a) => !a.faite)) m.push('faire toutes les actions'); else if (p.actions.some((a) => a.efficace === undefined)) m.push('vérifier le résultat des actions, après le délai'); else if (!p.actions.at(-1)!.efficace) m.push('décider d’une nouvelle action : la dernière n’a pas suffi'); if (p.actions.some((a) => a.faite && !a.preuve?.trim())) m.push('garder une preuve de chaque action'); }
    if (f && !INTERNES.includes(p.type) && p.type !== "Constat d'audit" && !prouve(p.envoiFournisseur)) m.push(`prévenir ${f.nom}`);
  }
  if (lot && p.gravite === 'Santé') { const n = suitesLot(s, lot.numero, p.date).filter((x) => x.etat !== 'fait').length; if (n) m.push(`informer ${n} client(s) livré(s) avec ce lot`); }
  return m;
}

// ---- Changements qui demandent de revoir une preuve
export interface ARevoir { texte: string; detail: string; lien: string; qui: string }
export function aRevoir(s: Etat, jour = aujourdhui()): ARevoir[] {
  const r: ARevoir[] = []; const test = signees(s, 'tracabilite').map((f) => f.valeurs.date).sort().at(-1);
  if (test) for (const f of s.fournisseurs) if (!f.archive && (f.type === 'Transporteur' || f.type === 'Entrepôt') && f.decision.statut === 'approuve' && f.journal[0]?.date > test) r.push({ texte: `Refaire un test de traçabilité : ${f.nom} est nouveau`, detail: 'Le chemin des produits a changé depuis le dernier test', lien: 'r/tracabilite/nouveau', qui: 'Logistique' });
  if (s.societe.trim() !== s.identite.societe.trim() || s.profil.adresse.trim() !== s.identite.adresse.trim()) { const type = s.societe.trim() !== s.identite.societe.trim() ? 'Changement de nom' : 'Changement d’adresse'; r.push({ texte: `Prévenir l’organisme certificateur : ${type.toLowerCase()}`, detail: `Avant : ${s.identite.societe}, ${s.identite.adresse}`, lien: `r/organisme/nouveau/type=${encodeURIComponent(type)}`, qui: 'Direction' }); }
  for (const x of demandesClients(s)) if (x.probleme) r.push({ texte: `${x.d.parametre}, demandé par ${x.client.nom}`, detail: x.probleme, lien: `clients/${x.client.id}`, qui: 'Qualité' });
  for (const f of fichesActuelles(registre('acceptations')!, s.fiches)) if (f.signee) { const p = s.produits.find((y) => y.id === f.valeurs.produit); const v = p && specPour(p, f.valeurs.client).version; if (p && !p.archive && v && Number(f.valeurs.version) < v) r.push({ texte: `Faire accepter la version ${v} : ${p.nom}`, detail: s.clients.find((c) => c.id === f.valeurs.client)?.nom ?? '', lien: `r/acceptations/nouveau/produit=${p.id}&client=${f.valeurs.client}&version=${v}`, qui: 'Qualité' }); }
  const trou = trousPermanence(s, jour)[0]; if (trou) r.push({ texte: `Permanence à prévoir à partir du ${lisible(trou)}`, detail: 'Personne ne répond la nuit et le week-end', lien: 'r/permanences/nouveau', qui: 'Direction' });
  return r;
}
/** Premier jour de chaque trou dans les 30 prochains jours. */
export function trousPermanence(s: Etat, jour = aujourdhui(), duree = 30): Jour[] {
  const p = signees(s, 'permanences'); const [a, m, d] = jour.split('-').map(Number); const t: Jour[] = []; let avant = true;
  for (let i = 0; i <= duree; i++) { const j = dansNJours(i, new Date(a, m - 1, d)); const ok = p.some((f) => f.valeurs.debut <= j && f.valeurs.fin >= j); if (!ok && avant) t.push(j); avant = ok; } return t;
}
/** L'étude, le plan ou un document a-t-il vraiment changé depuis cette information ? */
export function risquesModifiesDepuis(s: Etat, jour: Jour): boolean { return s.etudes.some((e) => !!e.validee && e.validee.date >= jour) || s.fiches.some((f) => ['plan', 'fraude', 'origines'].includes(f.registre) && !!f.signee && f.signee.date >= jour); }
export const fraudeConcernee = (secteur?: string) => !secteur || secteur === 'Aliment' || secteur === 'Emballage';
