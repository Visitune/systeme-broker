import { useState, type ReactNode } from 'react';
import { lisible, niveau, type NiveauRisque } from './metier/regles';
import type { Tendance } from './metier/suivi';
import { aller } from './ui';

/** Bulle d'information, à la souris et au clavier. */
function useBulle() {
  const [b, setB] = useState<{ x: number; y: number; t: ReactNode } | null>(null);
  const sur = (t: ReactNode) => ({ onMouseMove: (e: React.MouseEvent) => setB({ x: e.clientX, y: e.clientY, t }), onMouseLeave: () => setB(null), onFocus: (e: React.FocusEvent) => { const r = e.currentTarget.getBoundingClientRect(); setB({ x: r.x + r.width / 2, y: r.y, t }); }, onBlur: () => setB(null) });
  return [sur, b && <div className="bulle" role="tooltip" style={{ left: Math.min(b.x + 14, innerWidth - 270), top: b.y + 16 }}>{b.t}</div>] as const;
}
export const Chiffres = ({ tetes, lignes }: { tetes: string[]; lignes: ReactNode[][] }) => <details className="chiffres"><summary>Voir les chiffres</summary><table><thead><tr>{tetes.map((t) => <th key={t}>{t}</th>)}</tr></thead><tbody>{lignes.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></details>;

export function Tuiles({ l }: { l: { nom: string; valeur: ReactNode; detail?: string; lien?: string }[] }) {
  return <div className="tuiles">{l.map((t) => { const c = <><small>{t.nom}</small><strong>{t.valeur}</strong>{t.detail && <span>{t.detail}</span>}</>; return t.lien ? <a key={t.nom} href={`#/${t.lien}`}>{c}</a> : <div key={t.nom}>{c}</div>; })}</div>;
}
export type Teinte = 'bon' | 'alerte' | 'serieux' | 'critique' | 'neutre' | 's1' | 's2' | 's3';
const SIGNE: Partial<Record<Teinte, string>> = { bon: '✓', alerte: '!', serieux: '!!', critique: '✕' };
/** Parts d'un tout. Les nombres sont dans la légende, jamais dans la couleur seule. */
export function Segments({ parts, unite = '' }: { parts: { nom: string; valeur: number; teinte: Teinte; lien?: string }[]; unite?: string }) {
  const [sur, bulle] = useBulle(); const v = parts.filter((p) => p.valeur > 0); const total = v.reduce((t, p) => t + p.valeur, 0);
  if (!total) return <p className="vide">Rien à montrer pour l’instant.</p>;
  return <div><div className="segments">{v.map((p) => <i key={p.nom} tabIndex={0} role="img" aria-label={`${p.nom} : ${p.valeur} ${unite}`} className={`t-${p.teinte}`} style={{ flexGrow: p.valeur }} {...sur(<><strong>{p.valeur} {unite}</strong> {p.nom}, {Math.round((p.valeur / total) * 100)} %</>)} />)}</div>
    <ul className="legende">{v.map((p) => <li key={p.nom}><i className={`t-${p.teinte}`}>{SIGNE[p.teinte]}</i>{p.lien ? <a href={`#/${p.lien}`}>{p.nom}</a> : p.nom} <strong>{p.valeur}</strong></li>)}</ul>{bulle}</div>;
}
/** Comparer des quantités, une ligne par nom. */
export function Barres({ l, max, unite = '', repere }: { l: { nom: string; valeur: number; detail?: string; lien?: string }[]; max?: number; unite?: string; repere?: { nom: string; valeur: number } }) {
  const [sur, bulle] = useBulle(); const m = max ?? Math.max(1, ...l.map((x) => x.valeur));
  return <div className="barres">{l.map((x) => <div key={x.nom} {...sur(<><strong>{x.valeur} {unite}</strong> {x.nom}{x.detail && <><br />{x.detail}</>}</>)}><span>{x.lien ? <a href={`#/${x.lien}`}>{x.nom}</a> : x.nom}</span><div className="piste"><i style={{ width: `${Math.min(100, (x.valeur / m) * 100)}%` }} />{repere && <b style={{ left: `${(repere.valeur / m) * 100}%` }} />}</div><em>{x.valeur}{unite && ` ${unite}`}</em></div>)}{repere && <p className="aide">Le trait en pointillés marque {repere.valeur}{unite && ` ${unite}`} : {repere.nom}.</p>}{bulle}</div>;
}
/** Nombre par mois, sur douze mois. */
export function Mois({ dates, nom }: { dates: string[]; nom: string }) {
  const [sur, bulle] = useBulle(); const a = new Date(); const mois = Array.from({ length: 12 }, (_, i) => { const d = new Date(a.getFullYear(), a.getMonth() - 11 + i, 1); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return { k, t: d.toLocaleDateString('fr-FR', { month: 'short' }), long: d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), n: dates.filter((x) => x.startsWith(k)).length }; }); const m = Math.max(4, ...mois.map((x) => x.n));
  return <div><div className="mois" role="group" aria-label={`${nom} par mois`}>{mois.map((x) => <div key={x.k} {...sur(<><strong>{x.n}</strong> {nom}, {x.long}</>)}><em>{x.n || ''}</em><i style={{ height: `${(x.n / m) * 108}px` }} /><small>{x.t}</small></div>)}</div>{bulle}<Chiffres tetes={['Mois', nom]} lignes={mois.map((x) => [x.long, x.n])} /></div>;
}
/** Résultats dans le temps, avec les limites. */
export function Courbe({ t }: { t: Tendance }) {
  const [sur, bulle] = useBulle(); const W = 760, H = 230, g = 46, d = 150, h = 14, b = 28; const jours = t.points.map((p) => Date.parse(p.date)); const x0 = Math.min(...jours), x1 = Math.max(...jours);
  const max = Math.max(t.limite || 0, t.legale ?? 0, ...t.points.map((p) => p.valeur)) * 1.12 || 1; const x = (j: number) => x1 === x0 ? g + (W - g - d) / 2 : g + ((j - x0) / (x1 - x0)) * (W - g - d), y = (v: number) => h + (1 - v / max) * (H - h - b);
  const pas = [0, 0.25, 0.5, 0.75].map((k) => k * max); const n = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: max < 5 ? 2 : 0 }); const limites = [...(t.limite > 0 ? [{ nom: t.legale && t.legale !== t.limite ? 'Notre limite' : 'Limite', v: t.limite }] : []), ...(t.legale && t.legale !== t.limite ? [{ nom: 'Loi', v: t.legale }] : [])];
  return <div className="courbe"><svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${t.parametre}, ${t.produit.nom}`}>
    {pas.map((v) => <g key={v}><line x1={g} x2={W - d} y1={y(v)} y2={y(v)} className="grille" /><text x={g - 8} y={y(v) + 4} textAnchor="end">{n(v)}</text></g>)}
    {limites.map((l) => <g key={l.nom}><line x1={g} x2={W - d} y1={y(l.v)} y2={y(l.v)} className="limite" /><text x={W - d + 8} y={y(l.v) + 4} className="fort">{l.nom} : {n(l.v)} {t.unite}</text></g>)}
    <polyline points={t.points.map((p, i) => `${x(jours[i])},${y(p.valeur)}`).join(' ')} className="trace" />
    {t.points.map((p, i) => <a key={p.id} href={`#/r/analyses/${p.id}`} aria-label={`${p.valeur} ${t.unite}, lot ${p.lot}, ${lisible(p.date)}`} {...sur(<><strong>{n(p.valeur)} {t.unite}</strong><br />Lot {p.lot}, {lisible(p.date)}</>)}><circle cx={x(jours[i])} cy={y(p.valeur)} r="16" fill="transparent" /><circle cx={x(jours[i])} cy={y(p.valeur)} r="5" className="marque" />{(i === 0 || i === t.points.length - 1) && <text x={x(jours[i])} y={y(p.valeur) - 12} textAnchor="middle" className="fort">{n(p.valeur)}</text>}</a>)}
    {t.points.map((p, i) => (i === 0 || i === t.points.length - 1) && <text key={p.id} x={x(jours[i])} y={H - 8} textAnchor="middle">{lisible(p.date)}</text>)}
  </svg>{bulle}<Chiffres tetes={['Date', 'Lot', `Résultat ${t.unite && `(${t.unite})`}`]} lignes={t.points.map((p) => [lisible(p.date), p.lot, n(p.valeur)])} /></div>;
}
/** Validité des certificats : une ligne par certificat, de deux mois avant à dix-huit mois après aujourd'hui. */
export function Frise({ l }: { l: { nom: string; detail: string; debut?: string; fin: string; lien: string; teinte: Teinte; mot: string }[] }) {
  const [sur, bulle] = useBulle(); const J = 864e5, a = new Date(), t0 = new Date(a.getFullYear(), a.getMonth() - 2, 1).getTime(), t1 = new Date(a.getFullYear(), a.getMonth() + 18, 1).getTime(); const pc = (t: number) => Math.max(0, Math.min(100, ((t - t0) / (t1 - t0)) * 100));
  const reperes = Array.from({ length: 7 }, (_, i) => new Date(a.getFullYear(), a.getMonth() - 2 + i * 3, 1));
  return <div className="frise"><div className="axe"><span /><div>{reperes.map((d, i) => i < 6 || pc(d.getTime()) < 95 ? <small key={i} style={{ left: `${pc(d.getTime())}%` }}>{d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })}</small> : null)}</div><span /></div>
    {l.map((x, i) => { const fin = Date.parse(x.fin) + J; const g = pc(x.debut ? Date.parse(x.debut) : t0), d = pc(fin); return <div key={i} className="rangee" {...sur(<><strong>{x.nom}</strong><br />{x.detail}<br />Jusqu’au {lisible(x.fin)}</>)}><span><a href={`#/${x.lien}`}>{x.nom}</a><small>{x.detail}</small></span><div>{reperes.map((q, k) => <u key={k} style={{ left: `${pc(q.getTime())}%` }} />)}<i className={`t-${x.teinte}`} style={{ left: `${g}%`, width: `${Math.max(0.8, d - g)}%` }} /><b style={{ left: `${pc(a.getTime())}%` }} /></div><span className="mot"><i className={`t-${x.teinte}`}>{SIGNE[x.teinte]}</i>{x.mot}</span></div>; })}<p className="aide">Trait vertical : aujourd’hui.</p>{bulle}</div>;
}
const COLS = [1, 2, 3, 4];
/** Tous les dangers sur une grille. Cliquer une case filtre la liste. */
export function Grille({ l, choix, set, lignes, colonnes }: { l: { gravite: number; probabilite: number; texte: string }[]; choix: string; set: (c: string) => void; lignes: string[]; colonnes: string[] }) {
  const [sur, bulle] = useBulle();
  return <div className="grille-risques">{[4, 3, 2, 1].map((g) => <div key={g}><span>{lignes[g]}</span>{COLS.map((p) => { const x = l.filter((d) => d.gravite === g && d.probabilite === p), k = `${g}-${p}`; return <button type="button" key={p} className={niveau(g, p)} disabled={!x.length} aria-pressed={choix === k} aria-label={`${lignes[g]}, ${colonnes[p]} : ${x.length} danger(s)`} onClick={() => set(choix === k ? '' : k)} {...(x.length ? sur(<><strong>{x.length} danger(s)</strong>{x.slice(0, 6).map((d, i) => <div key={i}>{d.texte}</div>)}</>) : {})}>{x.length || ''}</button>; })}</div>)}<div><span />{COLS.map((p) => <small key={p}>{colonnes[p]}</small>)}</div>{bulle}</div>;
}
export const MOT_NIVEAU: Record<NiveauRisque, string> = { faible: 'Faible', moyen: 'Moyen', eleve: 'Élevé' };
/** Petite barre d'avancement avec son nombre. */
export const Avance = ({ fait, total }: { fait: number; total: number }) => <span className="avance" aria-label={`${fait} sur ${total}`}><i><b style={{ width: `${total ? (fait / total) * 100 : 100}%` }} /></i>{fait} / {total}</span>;
export function VueCellules({ colonnes, l }: { colonnes: readonly string[]; l: { nom: string; sous: string; lien: string; cellules: { niveau: NiveauRisque | null; detail: string; lien: string; mot?: string; so?: boolean }[] }[] }) {
  const [sur, bulle] = useBulle();
  return <div className="defile"><table className="vue"><thead><tr><th>Produit</th>{colonnes.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{l.map((x) => <tr key={x.lien}><td><a href={`#/${x.lien}`}>{x.nom}</a><small>{x.sous}</small></td>{x.cellules.map((c, i) => <td key={i}><button type="button" className={c.niveau ?? (c.so ? 'so' : 'vide')} onClick={() => aller(c.lien)} {...sur(c.detail)}>{c.niveau ? c.mot ?? MOT_NIVEAU[c.niveau] : c.so ? 'Ne s’applique pas' : 'À étudier'}</button></td>)}</tr>)}</tbody></table>{bulle}</div>;
}
