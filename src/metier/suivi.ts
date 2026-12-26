import { blocageDe, demandesClients, fraudeConcernee, memeAnalyse, prestataireCouvert, retraitComplet } from './enchainements';
import { horsUE, simple } from './listes';
export { memeAnalyse };
import { aujourdhui, bilan, classer, clientsDuLot, niveau, niveauApres, statutFournisseur, type NiveauRisque } from './regles';
import { etatAnalyse, fichesActuelles, nombre, registre } from './registres';
import type { Etat, Fiche, Livraison, Produit } from './types';

// ---- Livraisons et lots
/** Pièces attendues pour cette livraison : la douane seulement à l'import, la température seulement au froid. */
export function piecesLivraison(l: Livraison, s: Etat): { nom: string; etat: 'classee' | 'attendue' | 'sans-objet' }[] {
  const lot = s.lots.find((x) => x.numero === l.lot), p = s.produits.find((x) => x.id === lot?.produitId), f = s.fournisseurs.find((x) => x.id === lot?.fournisseurId);
  const noms = s.piecesLivraison.filter((r) => r.nom.trim() && (r.si === 'toujours' || (r.si === 'import' ? horsUE(f?.pays ?? '') : p?.froid))).map((r) => r.nom);
  return [...new Set([...noms, ...l.pieces])].map((nom) => ({ nom, etat: l.pieces.includes(nom) ? 'classee' : l.sansObjet?.includes(nom) ? 'sans-objet' : 'attendue' }));
}
export function dossierLivraison(l: Livraison, s: Etat) { const x = piecesLivraison(l, s).filter((p) => p.etat !== 'sans-objet'); return { total: x.length, bon: x.filter((p) => p.etat === 'classee').length }; }
export const lotBloque = (s: Etat, lot: string) => blocageDe(s, lot).bloque;
export interface ControleLot { nom: string; ok: boolean; detail: string; lien: string }
/** Ce qu'un auditeur, ou une crise, demanderait pour ce lot. */
export function controlesLot(numero: string, s: Etat): ControleLot[] {
  const lot = s.lots.find((l) => l.numero === numero); if (!lot) return [];
  const livs = s.livraisons.filter((l) => l.lot === numero), b = bilan(lot, s.livraisons), an = s.fiches.filter((f) => f.registre === 'analyses' && f.valeurs.lot === numero); const mauvais = an.filter((f) => etatAnalyse(f.valeurs)[0] === 'danger').length;
  const manque = livs.reduce((t, l) => { const d = dossierLivraison(l, s); return t + d.total - d.bon; }, 0); const prevu = s.fiches.filter((f) => f.registre === 'plan' && f.valeurs.produit === lot.produitId);
  const faits = prevu.filter((p) => an.some((a) => memeAnalyse(a.valeurs.parametre, p.valeurs.parametre))).length; const lotEntier = prevu.filter((p) => /chaque lot/i.test(p.valeurs.rythme)); const manqueLot = lotEntier.filter((p) => !an.some((a) => memeAnalyse(a.valeurs.parametre, p.valeurs.parametre)));
  const tr = s.fiches.filter((f) => f.registre === 'transports' && livs.some((l) => l.id === f.valeurs.livraison));
  return [
    { nom: 'Origine et fabrication', ok: !!lot.usine && !!lot.fabrique, detail: lot.usine ? `${lot.usine}${lot.origine ? `, matières : ${lot.origine}` : ''}` : 'Site, date de fabrication et matières à noter', lien: `lots/${numero}` },
    { nom: 'Quantités', ok: b.pourcent === 100 && b.compte, detail: !b.compte ? 'Stock à compter sur place' : b.ecart ? `Écart de ${b.ecart} à expliquer` : 'Tout est retrouvé', lien: `lots/${numero}` },
    { nom: 'Pièces des livraisons', ok: !!livs.length && !manque, detail: !livs.length ? 'Pas encore livré' : manque ? `${manque} pièce(s) à classer` : `${livs.length} dossier(s) complet(s)`, lien: `lots/${numero}` },
    { nom: 'Analyses', ok: !mauvais && !manqueLot.length, detail: mauvais ? `${mauvais} non conforme(s)` : manqueLot.length ? `Prévues à chaque lot, sans résultat : ${manqueLot.map((p) => p.valeurs.parametre).join(', ')}` : `${an.length} résultat(s), ${faits} contrôle(s) du plan sur ${prevu.length}`, lien: 'r/analyses' },
    { nom: 'Transport', ok: !!tr.length && tr.every((f) => registre('transports')!.etat!(f.valeurs, s)[0] === 'ok'), detail: `${tr.length} contrôle(s) pour ${livs.length} livraison(s)`, lien: 'r/transports' },
    { nom: 'Échantillon gardé', ok: s.fiches.some((f) => f.registre === 'echantillons' && f.valeurs.lot === numero), detail: s.fiches.some((f) => f.registre === 'echantillons' && f.valeurs.lot === numero) ? 'Oui' : 'Non (nécessaire si un client le demande)', lien: 'r/echantillons' },
    { nom: 'Liberté du lot', ok: !lotBloque(s, numero), detail: lotBloque(s, numero) ? 'Bloqué' : 'Aucun blocage en cours', lien: 'r/blocages' },
  ];
}
export const repartition = (numero: string, s: Etat) => { const lot = s.lots.find((l) => l.numero === numero)!; const b = bilan(lot, s.livraisons); return [...clientsDuLot(numero, s.livraisons).map((c) => ({ nom: s.clients.find((x) => x.id === c.clientId)?.nom ?? '?', valeur: c.quantite })), ...(b.sorti ? [{ nom: 'Détruit ou renvoyé', valeur: b.sorti }] : []), { nom: 'En stock', valeur: Math.max(0, b.stock) }, { nom: 'Écart', valeur: Math.max(0, b.ecart) }]; };

// ---- Analyses
export interface Point { date: string; valeur: number; lot: string; id: string }
export interface Tendance { produit: Produit; parametre: string; unite: string; limite: number; legale?: number; points: Point[]; message: string; ton: 'ok' | 'attention' | 'danger' }
export function tendances(s: Etat): Tendance[] {
  const m = new Map<string, Fiche[]>();
  for (const f of s.fiches) if (f.registre === 'analyses' && f.signee && !Number.isNaN(nombre(f.valeurs.valeur))) { const p = s.lots.find((l) => l.numero === f.valeurs.lot)?.produitId; if (p) { const k = `${p}|${simple(f.valeurs.parametre)}`; m.set(k, [...(m.get(k) ?? []), f]); } }
  return [...m].map(([k, l]): Tendance => {
    const t = l.sort((a, b) => a.valeurs.recu.localeCompare(b.valeurs.recu)), d = t.at(-1)!.valeurs; const points = t.map((f) => ({ date: f.valeurs.recu, valeur: nombre(f.valeurs.valeur), lot: f.valeurs.lot, id: f.id })); const lim = nombre(d.limite), n = points.map((p) => p.valeur), x = n.at(-1)!;
    const monte = n.length >= 3 && n.at(-1)! > n.at(-2)! && n.at(-2)! > n.at(-3)!;
    const [ton, message]: [Tendance['ton'], string] = x > lim ? ['danger', 'Au-dessus de la limite'] : x >= lim * 0.8 ? ['attention', 'Proche de la limite'] : monte ? ['attention', 'En hausse trois fois de suite'] : ['ok', points.length < 3 ? 'Trop peu de résultats pour voir une tendance' : 'Stable, sous la limite'];
    return { produit: s.produits.find((p) => p.id === k.split('|')[0])!, parametre: d.parametre, unite: d.unite ?? '', limite: lim, legale: nombre(d.legale) || undefined, points, message, ton };
  }).filter((t) => t.produit).sort((a, b) => b.points.length - a.points.length);
}
/** Quantité livrée depuis la dernière analyse, pour les contrôles « toutes les N unités ». */
export function duParQuantite(f: Fiche, s: Etat): { livre: number; seuil: number; depuis?: string } | null {
  const seuil = nombre(f.valeurs.quantite); if (!(seuil > 0)) return null;
  const lots = s.lots.filter((l) => l.produitId === f.valeurs.produit).map((l) => l.numero);
  const depuis = s.fiches.filter((x) => x.registre === 'analyses' && x.signee && lots.includes(x.valeurs.lot) && memeAnalyse(x.valeurs.parametre, f.valeurs.parametre)).map((x) => x.valeurs.recu).sort().at(-1);
  const livre = s.livraisons.filter((l) => lots.includes(l.lot) && l.date <= aujourdhui() && (!depuis || l.date > depuis) && (!f.valeurs.client || l.clientId === f.valeurs.client)).reduce((t, l) => t + l.quantite, 0);
  return { livre, seuil, depuis };
}
export const toutesDues = (s: Etat) => fichesActuelles(registre('plan')!, s.fiches).flatMap((f) => { const d = duParQuantite(f, s); return d && d.livre >= d.seuil ? [{ id: f.id, nom: `${f.valeurs.parametre}, ${s.produits.find((p) => p.id === f.valeurs.produit)?.nom ?? ''}`, detail: `${d.livre} livrés depuis la dernière analyse, limite ${d.seuil}` }] : []; });

// ---- Vue d'ensemble des risques
export interface CelluleRisque { niveau: NiveauRisque | null; detail: string; lien: string; so?: boolean }
const MOT: Record<string, NiveauRisque> = { Faible: 'faible', Moyen: 'moyen', Élevé: 'eleve' }; const RANG: NiveauRisque[] = ['faible', 'moyen', 'eleve'];
const max = (l: NiveauRisque[]): NiveauRisque | null => l.length ? RANG[Math.max(...l.map((x) => RANG.indexOf(x)))] : null;
export const COLONNES_RISQUE = ['Danger, avant mesure', 'Danger, après mesure', 'Fraude', 'Origine', 'Fournisseurs', 'Contrôles prévus'] as const;
/** Une ligne par produit : ce qui est étudié, à quel niveau, et ce qui manque. */
export function vueRisques(s: Etat): { produit: Produit; cellules: CelluleRisque[] }[] {
  const dangers = s.etudes.flatMap((e) => e.dangers); const ok = (r: string) => fichesActuelles(registre(r)!, s.fiches).filter((f) => f.signee);
  return s.produits.filter((p) => !p.archive).map((p) => {
    const d = dangers.filter((x) => simple(x.famille) === simple(p.famille) || /^tous/i.test(x.famille)); const propres = d.some((x) => simple(x.famille) === simple(p.famille)); const fs = s.fournisseurs.filter((f) => !f.archive && f.produits.includes(p.id)); const actifs = fs.filter((f) => f.decision.statut !== 'bloque');
    const fr = ok('fraude').filter((f) => f.valeurs.produit === p.id || simple(p.nom).includes(simple(f.valeurs.sujet)) || simple(f.valeurs.sujet).includes(simple(p.nom))); const or = ok('origines').filter((f) => simple(f.valeurs.zone).includes(simple(p.origine)) || simple(p.origine).includes(simple(f.valeurs.zone)));
    const pl = ok('plan').filter((f) => f.valeurs.produit === p.id); const nf = max(actifs.flatMap((f) => f.risques.map((r) => MOT[r.niveau])));
    const mot = (n: NiveauRisque | null) => ({ faible: 'Faible', moyen: 'Moyen', eleve: 'Élevé' })[n ?? 'faible'];
    return { produit: p, cellules: [
      { niveau: propres ? max(d.map((x) => niveau(x.gravite, x.probabilite))) : null, detail: propres ? `${d.length} danger(s) étudié(s), ${d.filter((x) => classer(x) === 'Point critique').length} point(s) critique(s)` : `Aucun danger noté pour la famille « ${p.famille} »`, lien: 'systeme/risques' },
      { niveau: propres ? max(d.map(niveauApres)) : null, detail: propres ? 'Risque qui reste quand les mesures fonctionnent' : 'À étudier', lien: 'systeme/risques' },
      !fr.length && !fraudeConcernee(p.secteur) ? { niveau: null, so: true, detail: 'Ne s’applique pas : ni aliment, ni emballage alimentaire', lien: 'r/fraude' } : { niveau: max(fr.map((f) => MOT[registre('fraude')!.etat!(f.valeurs, s)[1].split(' ')[0]])), detail: fr.map((f) => `${f.valeurs.type} : ${registre('fraude')!.etat!(f.valeurs, s)[1]}`).join(' ; ') || 'Aucune étude de fraude', lien: fr[0] ? `r/fraude/${fr[0].id}` : 'r/fraude/nouveau' },
      { niveau: max(or.map((f) => MOT[f.valeurs.niveau])), detail: or.map((f) => `${f.valeurs.zone} : ${f.valeurs.niveau}`).join(' ; ') || `Aucune fiche pour l’origine « ${p.origine} »`, lien: or[0] ? `r/origines/${or[0].id}` : 'r/origines/nouveau' },
      { niveau: nf, detail: fs.map((f) => `${f.nom} : ${{ approuve: 'approuvé', conditions: 'sous conditions', bloque: 'bloqué', 'en-cours': 'en cours' }[statutFournisseur(f).statut]}`).join(' ; ') + (nf ? `. Risque ${mot(nf).toLowerCase()}` : fs.length ? '' : 'Aucun fournisseur'), lien: actifs[0] ? `fournisseurs/${actifs[0].id}` : 'fournisseurs' },
      { niveau: pl.length ? 'faible' : null, detail: pl.length ? `${pl.length} contrôle(s) : ${pl.map((f) => f.valeurs.parametre).join(', ')}` : 'Aucun contrôle prévu', lien: 'r/plan' },
    ] };
  });
}

// ---- Où en est le système
export interface Avancee { titre: string; lien: string; fait: number; total: number; reste: string[] }
/** Compte ce qui est rempli dans chaque partie, et nomme ce qui manque. */
export function avancees(s: Etat, extra: { fournisseurs: [number, number]; documents: [number, number]; formations: [number, number] }): Avancee[] {
  const ps = s.produits.filter((p) => !p.archive), fs = s.fournisseurs.filter((f) => !f.archive && f.decision.statut !== 'bloque'), cl = s.clients.filter((c) => !c.archive); const signe = (r: string) => s.fiches.filter((f) => f.registre === r && f.signee);
  const l = (titre: string, lien: string, points: [boolean, string][]): Avancee => ({ titre, lien, fait: points.filter(([x]) => x).length, total: points.length, reste: points.filter(([x]) => !x).map(([, t]) => t) });
  const c = (titre: string, lien: string, [fait, total]: [number, number], t: string): Avancee => ({ titre, lien, fait, total, reste: total > fait ? [`${total - fait} ${t}`] : [] });
  const vide = (n: number, t: string): [boolean, string][] => n ? [] : [[false, t]]; const vue = vueRisques(s);
  return [
    l('Entreprise et équipe', 'equipe', [[!!s.profil.adresse && !!s.profil.activite && !!s.profil.stockage, 'Décrire l’entreprise dans les réglages'], ...s.equipe.map((p): [boolean, string] => [signe('postes').some((f) => f.valeurs.personne === p.id), `Fiche de poste : ${p.nom}`])]),
    c('Documents approuvés', 'documents', extra.documents, 'document(s) à approuver'), c('Formations à jour', 'equipe/formations', extra.formations, 'formation(s) à faire'),
    l('Clients', 'clients', [...vide(cl.length, 'Créer le premier client'), ...demandesClients(s).map((x): [boolean, string] => [!x.probleme, `Analyse exigée par ${x.client.nom} : ${x.d.parametre}`]), ...cl.flatMap((x): [boolean, string][] => [[!!x.analyses?.length || !!x.sansAnalyses, `Analyses exigées, ou aucune : ${x.nom}`], [!!x.contact.urgence, `Numéro d’urgence : ${x.nom}`], [signe('contrats').some((f) => f.valeurs.client === x.id), `Contrat : ${x.nom}`]])]),
    c('Pièces des fournisseurs', 'fournisseurs/pieces', extra.fournisseurs, 'pièce(s) à obtenir'),
    l('Évaluations des fournisseurs', 'r/evaluations', [...vide(fs.length, 'Créer le premier fournisseur'), ...fs.map((f): [boolean, string] => [signe('evaluations').some((x) => x.valeurs.fournisseur === f.id), `Évaluer ${f.nom}`]), ...fs.filter((f) => f.type === 'Transporteur' || f.type === 'Entrepôt').map((f): [boolean, string] => [prestataireCouvert(f, s), `Certificat ou contrat : ${f.nom}`])]),
    l('Produits', 'produits', [...vide(ps.length, 'Créer le premier produit'), ...ps.flatMap((p): [boolean, string][] => [[!!p.spec.length, `Spécification : ${p.nom}`], [signe('descriptions').some((f) => f.valeurs.produit === p.id), `Description : ${p.nom}`], [signe('emballages').some((f) => f.valeurs.produit === p.id), `Emballage : ${p.nom}`], [signe('etiquettes').some((f) => f.valeurs.produit === p.id), `Étiquette : ${p.nom}`]])]),
    l('Risques', 'systeme/synthese', [...vide(vue.length, 'Créer les produits à étudier'), ...vue.flatMap((v) => v.cellules.map((x, i): [boolean, string] => [!!x.niveau || !!x.so, `${COLONNES_RISQUE[i]} : ${v.produit.nom}`])), ...s.fournisseurs.filter((f) => fs.includes(f) && f.type !== 'Laboratoire').map((f): [boolean, string] => [signe('malveillance').some((x) => x.valeurs.fournisseur === f.id), `Malveillance : ${f.nom}`])]),
    l('Traçabilité', 'lots', [...vide(s.lots.length, 'Enregistrer le premier lot'), [signe('tracabilite').some((f) => f.valeurs.date >= `${Number(aujourdhui().slice(0, 4)) - 1}${aujourdhui().slice(4)}`), 'Test de traçabilité de l’année'], ...s.livraisons.map((x): [boolean, string] => { const d = dossierLivraison(x, s); return [d.bon === d.total, `Pièces de la livraison ${x.id}`]; })]),
    l('Crise', 'crise', [[signe('contacts').length > 0, 'Contacts : autorités, avocat, assurance'], [signe('permanences').some((f) => f.valeurs.debut <= aujourdhui() && f.valeurs.fin >= aujourdhui()), 'Permanence du jour'], [s.retraits.some((r) => retraitComplet(r, s) && Date.now() - Date.parse(r.debut) < 366 * 864e5), 'Exercice de retrait de l’année']]),
    l('Direction', 'direction', [[signe('objectifs').length > 0, 'Fixer des objectifs'], [signe('culture').length > 0, 'Enquête sur la culture de sécurité'], [signe('veille').length > 0, 'Commencer la veille'], [s.revues.some((r) => r.signee && Date.now() - Date.parse(r.date) < 366 * 864e5), 'Revue de direction de l’année'], [s.audits.some((a) => a.fait && Date.now() - Date.parse(a.fait) < 366 * 864e5), 'Audit interne de l’année']]),
  ];
}
