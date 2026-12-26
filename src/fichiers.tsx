import { useState } from 'react';
import { FileText } from 'lucide-react';
import { joindre, ouvrirFichier } from './magasin';
import { nomFichier } from './metier/registres';

/** Nom cliquable si le fichier est gardé ici, simple nom sinon (données d'exemple). */
export function Fichier({ v }: { v?: string }) {
  const [err, setErr] = useState(''); if (!v) return null;
  return v.startsWith('fic:') ? <><button type="button" className="lien" onClick={() => void ouvrirFichier(v).catch((e: Error) => setErr(e.message))}><FileText size={14} /> {nomFichier(v)}</button>{err && <small role="alert">{err}</small>}</> : <span>{v}</span>;
}
export function ChoisirFichier({ v, set, nom }: { v: string; set: (v: string) => void; nom?: string }) {
  const [err, setErr] = useState('');
  return <><input type="file" aria-label={nom} onChange={(e) => { const f = e.target.files?.[0]; if (f) { setErr(''); joindre(f).then(set, (x: Error) => setErr(x.message)); } }} />{v && <small>Gardé : <Fichier v={v} /></small>}{err && <small className="retard" role="alert">{err}</small>}</>;
}
/** Bouton qui ouvre directement le choix du fichier. */
export function BoutonFichier({ children, set }: { children: string; set: (v: string) => void }) {
  const [err, setErr] = useState('');
  return <><label className="btn">{children}<input type="file" className="cache" onChange={(e) => { const f = e.target.files?.[0]; if (f) joindre(f).then(set, (x: Error) => setErr(x.message)); }} /></label>{err && <small className="retard" role="alert">{err}</small>}</>;
}
