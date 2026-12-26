import { retraitComplet } from './enchainements';
import { THEMES } from './themes';
import { aujourdhui, bilan, clientsDuLot, dansNJours, lisible, statutFournisseur } from './regles';
import { nomPersonne } from './registres';
import { besoinsDe, competence, enVigueur, rolesDe } from './systeme';
import type { Audit, Etat, SectionAudit, Theme } from './types';

export const EXTERNE = 'externe';
export const NOMS_EXEMPLE: Record<Theme['exemple'], string> = { affaire: 'Demande', fournisseur: 'Fournisseur', produit: 'Produit', lot: 'Lot', probleme: 'Problème', retrait: 'Retrait ou exercice', developpement: 'Développement', personne: 'Personne', document: 'Document', '': '' };

/** Tout ce que l'auditeur peut choisir, le plus parlant d'abord : récent, risqué ou encore ouvert. */
export function choixExemples(type: Theme['exemple'], s: Etat): { id: string; nom: string }[] {
  const nom = (l: { id: string; nom: string }[], id?: string) => l.find((x) => x.id === id)?.nom ?? '';
  switch (type) {
    case 'affaire': return [...s.affaires].sort((a, b) => b.ouverte.localeCompare(a.ouverte)).map((a) => ({ id: a.id, nom: a.titre }));
    case 'fournisseur': { const l = s.fournisseurs.filter((f) => !f.archive && f.decision.statut !== 'bloque'); const p = l.find((f) => f.type === 'Fabricant'), q = l.find((f) => f.type === 'Transporteur' || f.type === 'Entrepôt'); return [...new Set([p, q, ...l])].filter((f) => !!f).map((f) => ({ id: f.id, nom: `${f.nom}, ${f.type.toLowerCase()}` })); }
    case 'produit': return s.produits.filter((p) => !p.archive).sort((a, b) => a.responsabilite.localeCompare(b.responsabilite)).map((p) => ({ id: p.id, nom: p.nom }));
    case 'lot': return s.lots.map((l) => ({ l, n: s.livraisons.filter((x) => x.lot === l.numero).length })).sort((a, b) => b.n - a.n).map(({ l }) => ({ id: l.numero, nom: `${l.numero}, ${nom(s.produits, l.produitId)}` }));
    case 'probleme': return [...s.problemes].sort((a, b) => b.date.localeCompare(a.date)).map((p) => ({ id: p.id, nom: `${p.id}, ${p.titre}` }));
    case 'retrait': return [...s.retraits].sort((a, b) => b.debut.localeCompare(a.debut)).map((r) => ({ id: r.id, nom: `${r.exercice ? 'Exercice' : 'Retrait'} du ${lisible(r.debut)}, lot ${r.lot}` }));
    case 'developpement': return s.fiches.filter((f) => f.registre === 'developpements').map((f) => ({ id: f.id, nom: nom(s.produits, f.valeurs.produit) || f.valeurs.nom || f.valeurs.projet || `Dossier du ${lisible(f.creee)}` }));
    case 'personne': return s.equipe.map((p) => ({ id: p.id, nom: `${p.nom}, ${p.role}` }));
    case 'document': return s.documents.filter((d) => enVigueur(d)).map((d) => ({ id: d.id, nom: `${d.code}, ${d.titre}` }));
    default: return [];
  }
}
/** Ce que le système sait déjà de l'exemple, pour éviter de le recopier. */
export function faitsExemple(type: Theme['exemple'], id: string, s: Etat): { lien: string; faits: string[] } {
  const fiches = (r: string) => s.fiches.filter((f) => f.registre === r && f.signee);
  switch (type) {
    case 'affaire': { const a = s.affaires.find((x) => x.id === id); if (!a) break; return { lien: `affaires/${id}`, faits: [`${a.faisabilite.filter((x) => x.ok).length} vérification(s) de faisabilité sur ${a.faisabilite.length}`, `${a.lignes.filter((x) => x.etat === 'accepte').length} demande(s) acceptée(s) par le fournisseur sur ${a.lignes.length}`, a.validee ? 'Affaire validée' : 'Affaire pas encore validée'] }; }
    case 'fournisseur': { const f = s.fournisseurs.find((x) => x.id === id); if (!f) break; const ev = fiches('evaluations').filter((x) => x.valeurs.fournisseur === id).map((x) => x.valeurs.date).sort().at(-1); return { lien: `fournisseurs/${id}`, faits: [{ approuve: 'Approuvé', conditions: 'Sous conditions', bloque: 'Bloqué', 'en-cours': 'En cours' }[statutFournisseur(f).statut], f.certificats.length ? f.certificats.map((c) => `${c.referentiel} jusqu’au ${lisible(c.echeance)}${c.verifie ? ', vérifié' : ''}`).join(' ; ') : `Pas de certificat, ${f.accords.length} accord(s) client`, `${f.pieces.filter((p) => p.date).length} pièce(s) reçue(s) sur ${f.pieces.length}`, ev ? `Évalué le ${lisible(ev)}` : 'Jamais évalué'] }; }
    case 'produit': { const p = s.produits.find((x) => x.id === id); if (!p) break; const lots = s.lots.filter((l) => l.produitId === id).map((l) => l.numero); const n = (r: string) => fiches(r).filter((f) => f.valeurs.produit === id || lots.includes(f.valeurs.lot)).length; return { lien: `produits/${id}`, faits: [`Spécification version ${p.versionSpec}, ${p.spec.length} points`, `${n('plan')} contrôle(s) prévu(s), ${n('analyses')} résultat(s)`, `${n('etiquettes')} vérification(s) d’étiquette, ${n('emballages')} emballage(s)`] }; }
    case 'lot': { const l = s.lots.find((x) => x.numero === id); if (!l) break; const b = bilan(l, s.livraisons), c = clientsDuLot(id, s.livraisons), tr = [...new Set(s.livraisons.filter((x) => x.lot === id).map((x) => s.fournisseurs.find((f) => f.id === x.transporteurId)?.nom))]; const essai = fiches('tracabilite').filter((f) => f.valeurs.lot === id).sort((x, y) => y.valeurs.date.localeCompare(x.valeurs.date))[0];
      return { lien: `lots/${id}`, faits: [`Fournisseur : ${s.fournisseurs.find((f) => f.id === l.fournisseurId)?.nom ?? '?'}`, `Clients : ${c.map((x) => `${s.clients.find((y) => y.id === x.clientId)?.nom} (${x.quantite})`).join(', ') || 'aucun'}`, `Transport : ${tr.join(', ') || 'aucun'}`, `Acheté ${b.achete}, livré ${b.livre}, en stock ${b.stock}, écart ${b.ecart}, soit ${b.pourcent} % retrouvés`, essai ? `Test enregistré le ${lisible(essai.valeurs.date)} en ${essai.valeurs.minutes} minutes` : 'Aucun test enregistré pour ce lot'] }; }
    case 'probleme': { const p = s.problemes.find((x) => x.id === id); if (!p) break; const a = p.actions; return { lien: `qualite/${id}`, faits: [p.type, `${p.causes.filter(Boolean).length} « pourquoi » notés`, `${a.filter((x) => x.faite).length} action(s) faite(s) sur ${a.length}, ${a.filter((x) => x.efficace).length} efficace(s)`, p.clos ? 'Terminé' : 'Encore ouvert'] }; }
    case 'retrait': { const r = s.retraits.find((x) => x.id === id); if (!r) break; const l = s.livraisons.filter((x) => x.lot === r.lot).reduce((n, x) => n + x.quantite, 0); return { lien: 'crise/exercices', faits: [r.fin ? `Durée : ${Math.max(1, Math.round((Date.parse(r.fin) - Date.parse(r.debut)) / 60000))} min` : 'Pas terminé', `${Object.values(r.retrouve).reduce((n, x) => n + x, 0)} retrouvés sur ${l} livrés`, `${r.etapes.filter((e) => e.faite).length} étape(s) faite(s) sur ${r.etapes.length}`] }; }
    case 'personne': { const p = s.equipe.find((x) => x.id === id); if (!p) break; const b = besoinsDe(s, p), ok = b.filter((x) => ['ok', 'bientot'].includes(competence(s, id, x).etat)).length; return { lien: 'equipe/formations', faits: [rolesDe(p).join(', '), `${ok} formation(s) à jour sur ${b.length}`, `Remplacement : ${p.suppleant || 'personne'}`] }; }
    case 'document': { const d = s.documents.find((x) => x.id === id), v = d && enVigueur(d); if (!v) break; return { lien: `documents/${id}`, faits: [`Version ${v.n}, approuvée par ${v.approuvePar} le ${lisible(v.approuveLe)}`, `À relire le ${lisible(d.revue)}`] }; }
    case 'developpement': return { lien: `r/developpements/${id}`, faits: [] };
  }
  return { lien: '', faits: ['Ce dossier n’existe plus'] };
}

export const estForme = (s: Pick<Etat, 'fiches' | 'besoins' | 'equipe'>, id: string) => ['ok', 'bientot'].includes(competence(s as Etat, id, 'pg-audit').etat);
const auditeurPour = (s: Pick<Etat, 'equipe' | 'fiches' | 'besoins'>, responsable: string) => { const l = s.equipe.filter((p) => !rolesDe(p).includes(responsable)); return (l.find((p) => estForme(s, p.id)) ?? l[0])?.id ?? ''; };
export const versSection = (t: Theme, auditeur: string): SectionAudit => ({ theme: t.id, titre: t.titre, responsable: t.responsable, risque: t.risque, pourquoi: t.pourquoi, exemple: t.exemple, test: t.test, auditeur, exemples: [], vu: '', points: t.points.filter((p) => p.texte.trim()).map((p) => ({ ...p })) });
export const nouvelAudit = (s: Pick<Etat, 'equipe' | 'fiches' | 'themes' | 'besoins'>, id: string, prevu: string): Audit => ({ id, titre: `Audit interne ${prevu.slice(0, 4)}`, prevu, externe: '', sections: s.themes.map((t) => versSection(t, auditeurPour(s, t.responsable))), conclusion: '', transmisA: [] });

/** Nombre d'exemples attendus : deux si le risque est fort, dans la limite de ce qui existe. */
export const attendus = (x: SectionAudit, s: Etat) => x.exemple ? Math.min(x.risque === 'Fort' ? 2 : 1, choixExemples(x.exemple, s).length) : 0;
/** Deux tests pratiques ne peuvent pas être « conformes » sans leur fiche de l'année. */
export function testAbsent(point: string, s: Etat): string | null {
  const an = dansNJours(-366);
  if (point === 'lot-2' && !s.fiches.some((f) => f.registre === 'tracabilite' && f.signee && f.valeurs.date >= an)) return 'Aucun test de traçabilité signé dans l’année';
  if (point === 'crise-4' && !s.retraits.some((x) => retraitComplet(x, s) && x.debut >= an)) return 'Aucun exercice de retrait terminé dans l’année';
  return null;
}
export function resteSection(x: SectionAudit, a: Audit, s: Etat): string[] {
  const r: string[] = []; const p = s.equipe.find((y) => y.id === x.auditeur);
  if (x.auditeur === EXTERNE ? !a.externe.trim() : !p) r.push('choisir l’auditeur');
  else if (p && rolesDe(p).includes(x.responsable)) r.push(`changer d’auditeur : ${p.nom} ne peut pas vérifier son propre travail`);
  else if (p && !estForme(s, p.id)) r.push(`former ${p.nom} à l’audit, ou changer d’auditeur`);
  const n = x.points.filter((y) => !y.resultat).length; if (n) r.push(`${n} point(s) à voir`);
  if (x.points.some((y) => (y.resultat === 'ecart' || y.resultat === 'so') && !y.note?.trim())) r.push('expliquer chaque écart et chaque « sans objet »');
  for (const y of x.points) { const m = y.resultat === 'oui' && !a.fait ? testAbsent(y.id, s) : null; if (m) r.push(`faire le test ou noter un écart (${m.toLowerCase()})`); }
  const tousSo = x.points.length > 0 && x.points.every((y) => y.resultat === 'so');
  const m = attendus(x, s) - x.exemples.length; if (m > 0 && !tousSo) r.push(`choisir ${m} exemple(s) de plus`);
  if (!x.vu.trim() && !tousSo) r.push('écrire ce qui a été vu');
  return r;
}
export function resteAudit(a: Audit, s: Etat): string[] {
  const r: string[] = []; const n = a.sections.filter((x) => resteSection(x, a, s).length).length;
  if (n) r.push(`finir ${n} étape(s)`); if (!a.conclusion.trim()) r.push('écrire la conclusion');
  if (!s.equipe.some((p) => rolesDe(p).includes('Direction') && a.transmisA.includes(p.id))) r.push('présenter le résultat à la direction');
  return r;
}
export const nomAuditeur = (x: SectionAudit, a: Audit, s: Etat) => x.auditeur === EXTERNE ? a.externe || 'Personne extérieure' : x.auditeur ? nomPersonne(s, x.auditeur) : '';
export const comptes = (a: Audit) => { const p = a.sections.flatMap((x) => x.points); return { total: p.length, vus: p.filter((x) => x.resultat).length, ecarts: p.filter((x) => x.resultat === 'ecart').length, so: p.filter((x) => x.resultat === 'so').length }; };
/** Termine l'audit : chaque écart sans suivi devient un problème à traiter. */
export function terminer(e: Etat, id: string, numero: (e: Etat) => string) {
  const a = e.audits.find((x) => x.id === id)!; a.fait = aujourdhui();
  for (const x of a.sections) for (const p of x.points) if (p.resultat === 'ecart' && !p.problemeId) {
    p.problemeId = numero(e); e.problemes.unshift({ id: p.problemeId, type: "Constat d'audit", date: a.fait, titre: p.note!.trim(), gravite: 'Sérieux', description: `${a.titre}, étape « ${x.titre} ». Point vérifié : ${p.texte}`, causes: [], actions: [], origine: a.id, journal: [] });
  }
}

/** Données d'une version précédente : un petit audit par sujet, avec des questions. Rien de fait n'est perdu. */
export function migrer(e: Etat): Etat {
  type VieuxTheme = { id: string; titre: string; responsable: string; annuel: boolean; pourquoi: string; questions: string[] };
  type VieilAudit = { id: string; theme: string; prevu: string; auditeur: string; fait?: string; reponses: { question: string; reponse?: 'oui' | 'ecart' | 'so'; preuve: string; problemeId?: string }[]; conclusion: string; transmisA: string[] };
  const vieux = (e.themes as unknown as VieuxTheme[]).filter((t) => Array.isArray(t.questions)); const anciens = (e.audits as unknown as VieilAudit[]).filter((a) => Array.isArray(a.reponses));
  if (!vieux.length && !anciens.length) return e;
  const connus = ['demandes', 'fournisseurs', 'risques', 'analyses', 'lots', 'crise', 'problemes', 'emballages', 'developpement', 'logistique', 'fraude', 'documents', 'equipe', 'direction', 'audits'];
  if (vieux.length) e.themes = [...structuredClone(THEMES), ...vieux.filter((t) => !connus.includes(t.id)).map((t): Theme => ({ id: t.id, titre: t.titre, responsable: t.responsable, risque: t.annuel ? 'Fort' : 'Normal', pourquoi: t.pourquoi, exemple: '', test: '', points: t.questions.map((texte, i) => ({ id: `${t.id}-${i + 1}`, texte })) }))];
  const gardes = anciens.filter((a) => a.fait || a.reponses.some((r) => r.reponse || r.preuve.trim())).map((a): Audit => { const t = vieux.find((x) => x.id === a.theme); const titre = t?.titre ?? 'Sujet'; return { id: a.id, titre: `Audit « ${titre} »`, prevu: a.prevu, fait: a.fait, externe: '', conclusion: a.conclusion, transmisA: a.transmisA, sections: [{ theme: a.theme, titre, responsable: t?.responsable ?? '', risque: 'Normal', pourquoi: t?.pourquoi ?? '', exemple: '', test: '', auditeur: a.auditeur, exemples: [], date: a.fait, vu: a.reponses.filter((r) => r.preuve.trim()).map((r) => r.preuve).filter((x, i, l) => l.indexOf(x) === i).join('\n'), points: a.reponses.map((r, i) => ({ id: `${a.theme}-ancien-${i + 1}`, texte: r.question, resultat: r.reponse, note: r.reponse === 'ecart' || r.reponse === 'so' ? r.preuve : undefined, problemeId: r.problemeId })) }] }; });
  e.audits = [...(e.audits as Audit[]).filter((a) => Array.isArray(a.sections)), ...gardes];
  if (!e.audits.some((a) => !a.fait && a.sections.length > 1)) e.audits.push(nouvelAudit(e, `audit-${dansNJours(60)}`, dansNJours(60)));
  return e;
}
