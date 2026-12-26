import { useState } from 'react';
import { Barres, Chiffres, Courbe, Segments } from '../graphiques';
import { useEtat } from '../magasin';
import { evaluations, enUsage, plusMois, proposerNotes, rythmeEvaluation } from '../metier/fournisseurs';
import { bilan, dansNJours, lisible } from '../metier/regles';
import { afficher, CRITERES_FRAUDE, fichesActuelles, nombre, registre, risqueFraude, type V } from '../metier/registres';
import { duParQuantite, memeAnalyse, tendances } from '../metier/suivi';
import type { Etat } from '../metier/types';
import { Bloc, Pastille } from '../ui';

/** Graphique utile en haut d'un registre, quand il y en a un. */
export function Visuel({ id }: { id: string }) {
  switch (id) { case 'analyses': return <Analyses />; case 'plan': return <Plan />; case 'evaluations': return <Evaluations />; case 'fraude': return <Fraude />; case 'objectifs': return <Objectifs />; default: return null; }
}
function Analyses() {
  const s = useEtat(); const l = tendances(s); const [i, setI] = useState(0); const t = l[i] ?? l[0]; if (!t) return null;
  return <Bloc titre="Évolution des résultats" droite={<select aria-label="Analyse montrée" value={i} onChange={(e) => setI(Number(e.target.value))}>{l.map((x, k) => <option key={k} value={k}>{x.produit.nom} : {x.parametre}</option>)}</select>}><p><Pastille ton={t.ton}>{t.message}</Pastille></p><Courbe t={t} /></Bloc>;
}
function Plan() {
  const s = useEtat(); const l = fichesActuelles(registre('plan')!, s.fiches).flatMap((f) => { const d = duParQuantite(f, s); const p = s.produits.find((x) => x.id === f.valeurs.produit); return d && p ? [{ nom: `${f.valeurs.parametre}, ${p.nom}`, valeur: Math.round((d.livre / d.seuil) * 100), detail: `${d.livre} ${p.unite} livrés sur ${d.seuil}${d.depuis ? `, depuis le ${lisible(d.depuis)}` : ', jamais analysé'}`, lien: `r/plan/${f.id}` }] : []; });
  return l.length ? <Bloc titre="Analyses à refaire selon la quantité livrée" aide="À 100 %, l’analyse est à refaire. Le compte repart de zéro à chaque nouveau résultat."><Barres l={l} max={Math.max(100, ...l.map((x) => x.valeur))} unite="%" repere={{ nom: 'analyse à refaire', valeur: 100 }} /></Bloc> : null;
}
function Evaluations() {
  const s = useEtat(); const l = enUsage(s).flatMap((f) => { const e = evaluations(f, s).at(-1); return e ? [{ nom: f.nom, valeur: e.score, detail: `${e.decision}, ${lisible(e.date)}`, lien: `fournisseurs/${f.id}` }] : []; }).sort((a, b) => a.valeur - b.valeur); const sans = enUsage(s).filter((f) => !evaluations(f, s).length);
  return l.length || sans.length ? <Bloc titre="Dernière note de chaque fournisseur" aide="Bon à partir de 80 %. Insuffisant sous 55 %.">{l.length > 0 && <Barres l={l} max={100} unite="%" repere={{ nom: 'bonne note à partir d’ici', valeur: 80 }} />}{sans.length > 0 && <p>Jamais évalués : {sans.map((f, i) => <span key={f.id}>{i > 0 && ', '}<a href={`#/r/evaluations/nouveau/fournisseur=${f.id}`}>{f.nom}</a></span>)}</p>}</Bloc> : null;
}
function Fraude() {
  const s = useEtat(); const r = registre('fraude')!; const l = fichesActuelles(r, s.fiches).map((f) => ({ f, n: risqueFraude(f.valeurs) })).sort((a, b) => b.n - a.n); if (!l.length) return null;
  return <Bloc titre="Du plus exposé au moins exposé" aide="Élevé à partir de 14 sur 20, moyen à partir de 9."><Barres max={20} l={l.map(({ f, n }) => ({ nom: f.valeurs.sujet, valeur: n, detail: f.valeurs.raison, lien: `r/fraude/${f.id}` }))} repere={{ nom: 'risque élevé à partir d’ici', valeur: 14 }} /><Chiffres tetes={['Produit', ...CRITERES_FRAUDE.map((c) => r.champs.find((x) => x.id === c)?.nom.replace(/ \(.*/, '') ?? c)]} lignes={l.map(({ f }) => [f.valeurs.sujet, ...CRITERES_FRAUDE.map((c) => f.valeurs[c])])} /></Bloc>;
}
function Objectifs() {
  const s = useEtat(); const r = registre('objectifs')!; const l = fichesActuelles(r, s.fiches).filter((f) => nombre(f.valeurs.cible) > 0 && !Number.isNaN(nombre(f.valeurs.resultat))); if (!l.length) return null; const n = (k: string) => l.filter((f) => (r.etat!(f.valeurs, s)[0] === 'ok') === (k === 'ok')).length;
  return <Bloc titre="Résultats"><Segments unite="objectif(s)" parts={[{ nom: 'Atteints', valeur: n('ok'), teinte: 'bon' }, { nom: 'Pas atteints', valeur: n('non'), teinte: 'critique' }]} /><table className="suite"><thead><tr><th>Objectif</th><th>Résultat</th><th>Cible</th><th>État</th></tr></thead><tbody>{l.map((f) => { const e = r.etat!(f.valeurs, s); return <tr key={f.id}><td><a href={`#/r/objectifs/${f.id}`}>{f.valeurs.objectif}</a><small>{f.valeurs.mesure}</small></td><td>{f.valeurs.resultat}</td><td>{f.valeurs.sens === 'Au plus la cible' ? 'au plus' : 'au moins'} {f.valeurs.cible}</td><td><Pastille ton={e[0]}>{e[1]}</Pastille></td></tr>; })}</tbody></table></Bloc>;
}

export interface Conseil { bouton: string; valeurs: V; lignes: string[] }
/** Valeurs que les dossiers permettent de préremplir. La personne reste libre de les changer. */
export function conseils(id: string, v: V, s: Etat): Conseil[] {
  if (id === 'evaluations') { const f = s.fournisseurs.find((x) => x.id === v.fournisseur); if (!f) return []; const n = proposerNotes(f, s); const r = registre('evaluations')!; const m = rythmeEvaluation(f); return [{ bouton: 'Reprendre ces notes', valeurs: { ...Object.fromEntries(n.map((x) => [x.id, x.note])), prochaine: plusMois(v.date || dansNJours(0), m) }, lignes: [...n.map((x) => `${r.champs.find((c) => c.id === x.id)?.nom.replace(/ \(.*/, '') ?? x.id} : ${x.note} sur 4. ${x.raison}.`), `Prochaine évaluation dans ${m} mois, selon son risque.`, 'À juger vous-même : respect des lois et des engagements, service.'] }]; }
  if (id === 'tracabilite') { const l = s.lots.find((x) => x.numero === v.lot); if (!l) return []; const b = bilan(l, s.livraisons); return [{ bouton: 'Reprendre ce calcul', valeurs: { pourcent: String(b.pourcent), prochaine: dansNJours(365), ...(b.ecart ? {} : { ecart: 'Aucun écart.' }) }, lignes: [`${b.pourcent} % retrouvé d’après les livraisons et le stock.`] }]; }
  if (id === 'analyses') { const l = s.lots.find((x) => x.numero === v.lot); if (!l) return []; const plan = registre('plan')!; return fichesActuelles(plan, s.fiches).filter((f) => f.valeurs.produit === l.produitId && !memeAnalyse(v.parametre ?? '', f.valeurs.parametre)).map((f) => { const t = tendances(s).find((x) => x.produit.id === l.produitId && memeAnalyse(x.parametre, f.valeurs.parametre)); const lim = nombre(f.valeurs.limite.match(/^[\d,.]+/)?.[0]); return { bouton: `Remplir pour : ${f.valeurs.parametre}`, valeurs: { parametre: t?.parametre ?? f.valeurs.parametre, labo: f.valeurs.labo, ...(t ? { limite: String(t.limite).replace('.', ','), unite: t.unite, ...(t.legale ? { legale: String(t.legale).replace('.', ',') } : {}) } : Number.isNaN(lim) ? {} : { limite: String(lim).replace('.', ',') }) }, lignes: [`${f.valeurs.parametre} : ${f.valeurs.limite}, ${f.valeurs.rythme.toLowerCase()}${f.valeurs.client ? `, exigé par ${afficher({ id: '', nom: '', type: 'client' }, f.valeurs.client, s)}` : ''}`] }; }); }
  return [];
}
