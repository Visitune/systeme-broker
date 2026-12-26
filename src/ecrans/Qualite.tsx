import { useState } from 'react';
import { BoutonFichier, Fichier } from '../fichiers';
import { EditerAction, EditerProbleme } from './Editer';
import { modifier, useEtat } from '../magasin';
import { aujourdhui, dansNJours, DELAI_VERIFICATION, lisible, peutVerifier } from '../metier/regles';
import type { Probleme as P } from '../metier/types';
import { numeroProbleme } from './Registre';
import { aller, Bloc, Champ, Journal, OngletsDe, Page, Pastille } from '../ui';

const etatDe = (p: P) => p.clos ? 'Terminé' : !p.actions.length ? 'À analyser' : p.actions.some((a) => !a.faite) ? 'Action en cours' : 'Résultat à vérifier';
export function Qualite() {
  const s = useEtat();
  return <Page titre="Problèmes et actions" actions={<button className="btn principal" onClick={() => aller('qualite/nouveau')}>Noter un problème</button>}><OngletsDe actif="qualite" /><Bloc titre="Problèmes" aide="Une seule liste, quelle que soit l’origine."><table className="cliquable"><thead><tr><th>Problème</th><th>Origine</th><th>Date</th><th>Client</th><th>État</th></tr></thead><tbody>{s.problemes.map((p) => <tr key={p.id} onClick={() => aller(`qualite/${p.id}`)}><td><a href={`#/qualite/${p.id}`}>{p.titre}</a></td><td>{p.type}</td><td>{lisible(p.date)}</td><td>{s.clients.find((c) => c.id === p.clientId)?.nom ?? ''}</td><td><Pastille ton={p.clos ? 'ok' : 'attention'}>{etatDe(p)}</Pastille></td></tr>)}</tbody></table></Bloc></Page>;
}
export function NouveauProbleme() {
  const s = useEtat();
  const [type, setType] = useState<P['type']>('Réclamation client'); const [client, setClient] = useState(''); const [liv, setLiv] = useState(''); const [titre, setTitre] = useState(''); const [desc, setDesc] = useState(''); const [g, setG] = useState<P['gravite']>('Gêne');
  return <Page titre="Que se passe-t-il ?" sous="Une minute suffit. L’analyse viendra après." retour={['Problèmes', 'qualite']}><Bloc><form className="etroit" onSubmit={(e) => { e.preventDefault(); const id = numeroProbleme(s); modifier((x) => { x.problemes.unshift({ id, type, date: aujourdhui(), titre: titre.trim(), gravite: g, clientId: client || undefined, livraisonId: liv || undefined, description: desc, causes: [], actions: [], journal: [{ date: aujourdhui(), qui: x.moi, texte: 'Problème noté.' }] }); }); aller(`qualite/${id}`); }}>
    <fieldset className="choix"><legend>C’est…</legend>{(['Réclamation client', 'Produit non conforme', 'Défaut fournisseur', "Constat d'audit"] as const).map((t) => <label key={t}><input type="radio" name="type" checked={type === t} onChange={() => setType(t)} />{t}</label>)}</fieldset>
    <Champ nom="En une phrase"><input required value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. : boîtes gonflées dans un carton" /></Champ>
    <Champ nom="Client"><select value={client} onChange={(e) => { setClient(e.target.value); setLiv(''); }}><option value="">Aucun ou inconnu</option>{s.clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></Champ>
    <Champ nom="Livraison concernée, si connue"><select value={liv} onChange={(e) => setLiv(e.target.value)}><option value="">Pas encore connue</option>{s.livraisons.filter((l) => !client || l.clientId === client).map((l) => <option key={l.id} value={l.id}>{l.id}, {lisible(l.date)}, lot {l.lot}</option>)}</select></Champ>
    <fieldset className="choix"><legend>Gravité</legend>{(['Gêne', 'Sérieux', 'Santé'] as const).map((t) => <label key={t}><input type="radio" name="g" checked={g === t} onChange={() => setG(t)} />{t === 'Santé' ? 'Risque pour la santé' : t}</label>)}</fieldset>
    <Champ nom="Détails (facultatif)"><textarea value={desc} onChange={(e) => setDesc(e.target.value)} /></Champ><button className="btn principal">Enregistrer</button></form></Bloc></Page>;
}
export function Probleme({ id }: { id: string }) {
  const s = useEtat(); const p = s.problemes.find((x) => x.id === id); const [cause, setCause] = useState('');
  if (!p) return <Page titre="Problème introuvable" retour={['Problèmes', 'qualite']}><p>Cette fiche n’existe pas.</p></Page>;
  const maj = (g: (x: P) => void, t?: string) => modifier((e) => { const x = e.problemes.find((y) => y.id === id)!; g(x); if (t) x.journal.push({ date: aujourdhui(), qui: e.moi, texte: t }); });
  const liv = s.livraisons.find((l) => l.id === p.livraisonId); const lot = s.lots.find((l) => l.numero === liv?.lot); const f = s.fournisseurs.find((x) => x.id === lot?.fournisseurId);
  const fini = p.actions.length > 0 && p.actions.every((a) => a.efficace !== undefined) && p.actions.at(-1)!.efficace === true;
  return <Page titre={p.titre} sous={`${p.id} · ${p.type} · ${lisible(p.date)}`} retour={['Problèmes', 'qualite']} actions={<Pastille ton={p.clos ? 'ok' : 'attention'}>{etatDe(p)}</Pastille>}>
    {p.gravite === 'Santé' && !p.clos && <p className="bandeau bloque"><strong>Risque pour la santé.</strong> {lot ? <>Retrouvez tout de suite les clients du lot : <a href={`#/retrait/${lot.numero}`}>préparer un retrait du lot {lot.numero}</a>.</> : 'Identifiez la livraison pour retrouver les clients concernés.'}</p>}
    <div className="deux"><Bloc titre="Les faits" droite={!p.clos && <EditerProbleme p={p} />}><p>{p.description || 'Pas de détail pour l’instant.'}</p><dl><dt>Client</dt><dd>{s.clients.find((c) => c.id === p.clientId)?.nom ?? 'Non précisé'}</dd><dt>Livraison</dt><dd>{liv ? <a href={`#/livraisons/${liv.id}`}>{liv.id}</a> : 'À retrouver'}</dd><dt>Lot</dt><dd>{lot?.numero ?? 'À retrouver'}</dd><dt>Fournisseur</dt><dd>{f ? <a href={`#/fournisseurs/${f.id}`}>{f.nom}</a> : 'À retrouver'}</dd></dl></Bloc>
      <Bloc titre="Pourquoi est-ce arrivé ?" aide="Demandez « pourquoi ? » jusqu’à la vraie cause."><ol className="causes">{p.causes.map((c, i) => <li key={i}>{c}</li>)}</ol>{!p.clos && <form className="ligne-form" onSubmit={(e) => { e.preventDefault(); if (cause.trim()) { maj((x) => { x.causes.push(cause.trim()); }); setCause(''); } }}><input aria-label="Cause" placeholder={p.causes.length ? 'Et pourquoi ?' : 'Première explication…'} value={cause} onChange={(e) => setCause(e.target.value)} /><button className="btn">Ajouter</button></form>}</Bloc></div>
    <Bloc titre="Actions" aide={`Le résultat se vérifie au moins ${DELAI_VERIFICATION} jours après, pas le jour même.`} droite={!p.clos && <EditerAction p={p} />}>{p.actions.length ? <table><thead><tr><th>Action</th><th>Qui</th><th>Pour le</th><th>Faite</th><th>Résultat</th></tr></thead><tbody>{p.actions.map((a, i) => <tr key={a.id}><td>{a.texte}{a.preuve ? <small><Fichier v={a.preuve} /></small> : a.faite && <BoutonFichier set={(v) => maj((x) => { x.actions[i].preuve = v; }, 'Preuve jointe.')}>Joindre la preuve</BoutonFichier>}</td><td>{a.qui}</td><td>{lisible(a.pour)}</td><td>{a.faite ? lisible(a.faite) : <button className="btn" onClick={() => maj((x) => { x.actions[i].faite = aujourdhui(); x.actions[i].verifierLe = dansNJours(DELAI_VERIFICATION); }, `Action faite : ${a.texte}`)}>C’est fait</button>}{!a.faite && !p.clos && <EditerAction p={p} a={a} />}</td>
      <td>{a.efficace === true ? <Pastille ton="ok">Efficace</Pastille> : a.efficace === false ? <Pastille ton="danger">Insuffisant</Pastille> : peutVerifier(a) ? <span className="reponse"><button className="btn" onClick={() => maj((x) => { x.actions[i].efficace = true; }, 'Résultat vérifié : efficace.')}>Efficace</button><button className="btn" onClick={() => maj((x) => { x.actions[i].efficace = false; }, 'Résultat vérifié : insuffisant. Une nouvelle action est nécessaire.')}>Insuffisant</button></span> : a.verifierLe ? `À vérifier le ${lisible(a.verifierLe)}` : ''}</td></tr>)}</tbody></table> : <p className="vide">Aucune action décidée.</p>}
      {p.clos && <button className="btn" onClick={() => { const m = prompt('Pourquoi rouvrir ce problème ?'); if (m?.trim()) maj((x) => { delete x.clos; }, `Rouvert : ${m}`); }}>Rouvrir</button>}{fini && !p.clos && <button className="btn principal" onClick={() => maj((x) => { x.clos = aujourdhui(); }, 'Problème terminé.')}>Terminer</button>}</Bloc>
    <Bloc titre="Échanges"><Journal traces={p.journal} noter={(t) => maj(() => {}, t)} /></Bloc>
  </Page>;
}
