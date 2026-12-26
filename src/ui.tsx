import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { rubriqueDe } from './rubriques';
import { lisible, statutDate, type StatutFournisseur } from './metier/regles';

export const aller = (r: string) => { location.hash = `/${r}`; };

export function Page({ titre, sous, retour, actions, children }: { titre: string; sous?: ReactNode; retour?: [string, string]; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="page">
      {retour && <a className="fil" href={`#/${retour[1]}`}>{retour[0]} <ChevronRight size={14} /></a>}
      <header className="tete"><div><h1>{titre}</h1>{sous && <p className="sous">{sous}</p>}</div>{actions && <div className="actions">{actions}</div>}</header>
      {children}
    </div>
  );
}
export function Bloc({ titre, aide, droite, children }: { titre?: string; aide?: string; droite?: ReactNode; children: ReactNode }) {
  return <section className="bloc">{titre && <div className="bloc-tete"><div><h2>{titre}</h2>{aide && <p className="aide">{aide}</p>}</div>{droite}</div>}{children}</section>;
}
export type Ton = 'ok' | 'attention' | 'danger' | 'neutre';
export const Pastille = ({ ton, children }: { ton: Ton; children: ReactNode }) => <span className={`pastille ${ton}`}>{children}</span>;
export function PastilleDate({ date, avant }: { date: string; avant?: number }) {
  const s = statutDate(date, undefined, avant);
  return <Pastille ton={s === 'ok' ? 'ok' : s === 'a-prevoir' ? 'attention' : 'danger'}>{s === 'ok' ? 'À jour' : s === 'a-prevoir' ? 'À prévoir' : 'Dépassé'} · {lisible(date)}</Pastille>;
}
export function PastilleFournisseur({ statut }: { statut: StatutFournisseur }) {
  const m: Record<StatutFournisseur, [Ton, string]> = { approuve: ['ok', 'Approuvé'], conditions: ['attention', 'Sous conditions'], 'en-cours': ['neutre', 'En cours'], bloque: ['danger', 'Bloqué'] };
  return <Pastille ton={m[statut][0]}>{m[statut][1]}</Pastille>;
}
export const Champ = ({ nom, children }: { nom: string; children: ReactNode }) => <label className="champ"><span>{nom}</span>{children}</label>;
export function Onglets({ liste, actif }: { liste: [string, string][]; actif: string }) {
  return <nav className="onglets" aria-label="Sous-rubriques">{liste.map(([r, t]) => <a key={r} href={`#/${r}`} aria-current={r === actif ? 'page' : undefined}>{t}</a>)}</nav>;
}
export function OngletsDe({ actif }: { actif: string }) { const r = rubriqueDe(actif); return r ? <Onglets liste={r.onglets} actif={actif} /> : null; }
export function Fenetre({ titre, fermer, children, large }: { titre: string; fermer: () => void; children: ReactNode; large?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className={`fenetre ${large ? 'grande' : ''}`} aria-label={titre} onCancel={(e) => { e.preventDefault(); fermer(); }}>
    <div className="bloc-tete"><h2>{titre}</h2><button className="icone" aria-label="Fermer" onClick={fermer}><X size={18} /></button></div>{children}
  </dialog>;
}
export function Journal({ traces, noter }: { traces: { date: string; qui: string; texte: string }[]; noter?: (t: string) => void }) {
  const [t, setT] = useState('');
  return <>
    {noter && <form className="ligne-form" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { noter(t.trim()); setT(''); } }}>
      <input aria-label="Noter un appel ou un échange" placeholder="Noter un appel ou un échange…" value={t} onChange={(e) => setT(e.target.value)} /><button className="btn">Noter</button></form>}
    {traces.length ? <ul className="journal">{[...traces].reverse().map((x, i) => <li key={i}><time>{lisible(x.date)}</time><div>{x.texte}<small>{x.qui}</small></div></li>)}</ul> : <p className="vide">Rien de noté pour l’instant.</p>}
  </>;
}
