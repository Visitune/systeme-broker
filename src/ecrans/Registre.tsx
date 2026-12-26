import { useState } from 'react';
import { Lock, Printer } from 'lucide-react';
import { ChoisirFichier, Fichier } from '../fichiers';
import { modifier, uid, useEtat } from '../magasin';
import { aujourdhui, lisible } from '../metier/regles';
import { afficher, fichesActuelles, listeDe, manques, registre, registres, reprendre, type Champ, type Registre as Reg, type V } from '../metier/registres';
import { conseils, Visuel } from './Visuels';
import { corriger } from '../metier/systeme';
import { blocageDe } from '../metier/enchainements';
import { Suites } from './Suites';
import type { Etat, Fiche } from '../metier/types';
import { echapper, imprimerHTML } from '../outils/impression';
import { aller, Bloc, Champ as Ligne, Fenetre, OngletsDe, Page, Pastille, PastilleDate } from '../ui';

export const titreDe = (r: Reg, f: Fiche, s: Etat) => { const ch = r.champs.find((c) => c.requis && c.type !== 'date') ?? r.champs[0]; return afficher(ch, f.valeurs[ch.id], s) || 'Sans titre'; };

export function PageRegistre({ id, fiche, depart }: { id: string; fiche?: string; depart?: string }) {
  const s = useEtat(); const [q, setQ] = useState(''); const r = registre(id);
  if (!r) return <Page titre="Page introuvable"><p>Ce registre n’existe pas.</p></Page>;
  if (fiche) return <PageFiche key={fiche + (depart ?? '')} r={r} id={fiche} depart={Object.fromEntries(new URLSearchParams(depart))} />;
  const cols = r.champs.filter((c) => c.liste); const actuelles = new Set(fichesActuelles(r, s.fiches).map((f) => f.id));
  const lignes = s.fiches.filter((f) => f.registre === id).filter((f) => r.champs.map((c) => afficher(c, f.valeurs[c.id], s)).join(' ').toLowerCase().includes(q.toLowerCase())).sort((a, b) => (b.valeurs.date ?? b.creee).localeCompare(a.valeurs.date ?? a.creee));
  return <Page titre={r.titre} sous={r.aide} actions={<><button className="btn" onClick={() => imprimerHTML(r.titre, s.societe, `<table><tr>${cols.map((c) => `<th style="width:auto">${echapper(c.nom)}</th>`).join('')}<th style="width:auto">État</th></tr>${lignes.map((f) => `<tr>${cols.map((c) => `<td>${echapper(afficher(c, f.valeurs[c.id], s))}</td>`).join('')}<td>${echapper(f.signee ? r.etat?.(f.valeurs, s)[1] ?? 'Signée' : 'À signer')}</td></tr>`).join('')}</table>`)}><Printer size={15} /> Liste en PDF</button><button className="btn" onClick={() => imprimerHTML(`${r.titre} : fiche à remplir`, s.societe, `<table>${r.champs.map((c) => `<tr style="height:${c.type === 'long' ? 70 : 32}px"><th>${echapper(c.nom)}</th><td>${c.type === 'oui' ? '☐ Oui &nbsp; ☐ Non' : c.type === 'note' ? '1 &nbsp; 2 &nbsp; 3 &nbsp; 4' : c.type === 'choix' ? (c.options ?? []).map((o) => `☐ ${echapper(o)}`).join('<br>') : ''}</td></tr>`).join('')}</table><p>Nom, date et signature :</p>`)}>Fiche vierge</button><button className="btn principal" onClick={() => aller(`r/${id}/nouveau`)}>Ajouter {r.un}</button></>}><OngletsDe actif={`r/${id}`} />{!q && <Visuel id={id} />}
    <Bloc droite={<input aria-label="Chercher dans la liste" placeholder="Chercher…" value={q} onChange={(e) => setQ(e.target.value)} />} titre={`${lignes.length} fiche${lignes.length > 1 ? 's' : ''}`} aide={`Tenu par : ${r.qui}. Gardé : ${r.garder.toLowerCase()}.`}>
      <table className="cliquable"><thead><tr>{cols.map((c) => <th key={c.id}>{c.nom}</th>)}<th>État</th></tr></thead><tbody>{lignes.map((f) => { const e = r.etat?.(f.valeurs, s); return <tr key={f.id} onClick={() => aller(`r/${id}/${f.id}`)}>{cols.map((c, i) => { const t = afficher(c, f.valeurs[c.id], s); return <td key={c.id}>{i === 0 ? <a href={`#/r/${id}/${f.id}`}>{t || 'Sans titre'}</a> : c.id === r.echeance && f.valeurs[c.id] && actuelles.has(f.id) ? <PastilleDate date={f.valeurs[c.id]} /> : t}</td>; })}<td>{!f.signee ? <Pastille ton="attention">À signer</Pastille> : e ? <Pastille ton={e[0]}>{e[1]}</Pastille> : <Pastille ton="ok">Signée</Pastille>}</td></tr>; })}</tbody></table>{!lignes.length && <p className="vide">Aucune fiche.</p>}
      <p className="aide pied">Mode d’emploi : <a href={`#/documents/${r.document}`}>{s.documents.find((d) => d.code === r.document)?.titre}</a> · <a href={`#/reglages/formulaires/${id}`}>Adapter ce formulaire</a></p></Bloc></Page>;
}

function PageFiche({ r, id, depart }: { r: Reg; id: string; depart: V }) {
  const s = useEtat(); const neuve = id === 'nouveau'; const f = s.fiches.find((x) => x.id === id && x.registre === r.id);
  const source = neuve ? s.fiches.find((x) => x.id === depart.copie && x.registre === r.id) : undefined;
  const [edition, setEdition] = useState(neuve); const [v, setV] = useState<V>(() => ({ ...(source ? reprendre(r, source.valeurs, aujourdhui()) : neuve ? (r.champs.some((c) => c.id === 'date') ? { date: aujourdhui() } : {}) : f?.valeurs), ...(neuve && !source ? depart : {}) })); const [motif, setMotif] = useState(''); const [voir, setVoir] = useState<number | null>(null);
  if (!neuve && !f) return <Page titre="Fiche introuvable" retour={[r.titre, `r/${r.id}`]}><p>Cette fiche n’existe pas.</p></Page>;
  const m = manques(r, edition ? v : f!.valeurs, s); const e = f && r.etat?.(f.valeurs, s); const faits = r.faits?.(edition ? v : f!.valeurs, s) ?? []; const aides = edition ? conseils(r.id, v, s) : [];
  const enregistrer = (signer: boolean) => {
    const cle = f?.id ?? uid();
    modifier((x) => { let y = x.fiches.find((z) => z.id === cle); if (!y) { y = { id: cle, registre: r.id, valeurs: v, creee: aujourdhui(), par: x.moi, corrections: [] }; x.fiches.push(y); if (source) for (const e of x.etudes) for (const d of e.dangers) if (d.liens) d.liens = d.liens.map((l) => l === `r/${r.id}/${source.id}` ? `r/${r.id}/${cle}` : l); } else corriger(y, v, motif, x.moi); if (signer) y.signee = { date: aujourdhui(), par: x.moi }; if (y.signee) y.champs = r.champs; if (signer && r.id === 'organisme' && /^Changement/.test(v.type ?? '')) x.identite = { societe: x.societe, adresse: x.profil.adresse }; });
    if (neuve) aller(`r/${r.id}/${cle}`); else { setEdition(false); setMotif(''); }
  };
  const pb = f?.signee && r.probleme?.(f.valeurs, s); const deja = s.problemes.find((p) => p.origine === f?.id);
  const ouvrir = () => { const n = numeroProbleme(s); modifier((x) => { x.problemes.unshift({ id: n, type: r.id === 'objectifs' ? 'Objectif manqué' : r.id === 'tracabilite' ? 'Exercice' : ['evaluations', 'transports', 'audits-fournisseurs'].includes(r.id) ? 'Défaut fournisseur' : 'Contrôle ou analyse', date: aujourdhui(), titre: pb!, gravite: 'Sérieux', lot: f!.valeurs.lot || x.livraisons.find((l) => l.id === f!.valeurs.livraison)?.lot, fournisseurId: f!.valeurs.fournisseur || undefined, categorie: r.id === 'analyses' ? 'Analyse' : undefined, description: `Ouvert depuis : ${r.titre}, ${titreDe(r, f!, x)}.`, causes: [], actions: [], origine: f!.id, journal: [{ date: aujourdhui(), qui: x.moi, texte: 'Problème ouvert depuis un enregistrement.' }] }); }); aller(`qualite/${n}`); };
  const moi = s.equipe.find((p) => p.nom === s.moi);
  const cs = (f?.signee && f.champs) || r.champs;
  const ancienne = voir !== null ? f?.corrections[voir] : undefined;
  return <Page titre={neuve ? `Ajouter ${r.un}` : titreDe(r, f!, s)} sous={neuve ? r.aide : r.titre} retour={[r.titre, `r/${r.id}`]} actions={f && !edition && <>{e && <Pastille ton={e[0]}>{e[1]}</Pastille>}<button className="btn" onClick={() => imprimerHTML(`${r.titre} : ${titreDe(r, f, s)}`, s.societe, `<table>${cs.map((c) => `<tr><th>${echapper(c.nom)}</th><td>${echapper(afficher(c, f.valeurs[c.id], s))}</td></tr>`).join('')}</table><p>${f.signee ? `Signé par ${echapper(f.signee.par)} le ${lisible(f.signee.date)}` : 'Non signé'}</p>`)}><Printer size={15} /> Imprimer</button><button className="btn" onClick={() => { setV({ ...f.valeurs }); setEdition(true); }}>{f.signee ? 'Corriger' : 'Modifier'}</button>{f.signee && r.echeance && fichesActuelles(r, s.fiches).some((x) => x.id === f.id) && <button className="btn principal" onClick={() => { if (r.id !== 'programmes') { aller(`r/${r.id}/nouveau/copie=${f.id}`); return; } /* Les formations faites y sont rattachées : même fiche, ancienne version gardée. */ setV({ ...f.valeurs, date: aujourdhui(), prochaine: '' }); setMotif('Revue du contenu'); setEdition(true); }}>Refaire</button>}</>}>
    {source && <p className="bandeau en-cours"><strong>Repris de la fiche du {lisible(source.valeurs.date ?? source.creee)}.</strong> Relisez chaque texte. Les dates, notes, réponses, signatures et fichiers sont à redonner.</p>}
    {f && !f.signee && !edition && <p className="aide">Fiche commencée, pas encore signée. {r.id === 'blocages' && blocageDe(s, f.valeurs.lot).bloque ? 'Le lot reste bloqué jusqu’à une décision signée.' : <button className="lien" onClick={() => { if (confirm('Supprimer cette fiche non signée ?')) { aller(`r/${r.id}`); modifier((x) => { x.fiches = x.fiches.filter((y) => y.id !== f.id); }); } }}>Supprimer</button>}</p>}
    {f?.signee && !edition && <p className="bandeau approuve"><Lock size={15} /> <strong>Signée par {f.signee.par} le {lisible(f.signee.date)}.</strong> Une correction garde cette version.</p>}
    {r.id === 'infos' && f?.signee && !edition && moi && listeDe(f.valeurs.pour).includes(moi.id) && !listeDe(f.valeurs.lu).includes(moi.id) && <p className="bandeau conditions"><strong>Cette information vous est adressée.</strong> <button className="btn principal" onClick={() => modifier((x) => { const y = x.fiches.find((z) => z.id === f.id)!; y.valeurs.lu = [...listeDe(y.valeurs.lu), moi.id].join('|'); })}>J’ai lu</button></p>}
    {pb && !edition && <p className="bandeau bloque"><strong>{pb}.</strong> {deja ? <a href={`#/qualite/${deja.id}`}>Voir le suivi {deja.id}</a> : <button className="btn" onClick={ouvrir}>Ouvrir un problème</button>}</p>}
    {r.id === 'analyses' && f?.signee && !edition && f.valeurs.conforme === 'Non' && s.lots.some((l) => l.numero === f.valeurs.lot) && <Suites lot={f.valeurs.lot} motif={`Analyse non conforme : ${f.valeurs.parametre} ${f.valeurs.valeur} ${f.valeurs.unite ?? ''}`.trim()} origine="Laboratoire" depuis={f.creee} />}
    {faits.length > 0 && <Bloc titre="Ce que montrent les dossiers"><ul className="points">{faits.map((x) => <li key={x}>{x}</li>)}</ul></Bloc>}
    {aides.length > 0 && <Bloc titre="Préremplir à partir des dossiers" aide="Une aide pour aller plus vite. Vous restez libre de changer chaque réponse.">{aides.map((a) => <div key={a.bouton} className="conseil"><ul className="points">{a.lignes.map((x) => <li key={x}>{x}</li>)}</ul><button className="btn" onClick={() => setV((x) => ({ ...x, ...a.valeurs }))}>{a.bouton}</button></div>)}</Bloc>}
    <Bloc>{edition ? <form className="etroit" onSubmit={(x) => { x.preventDefault(); enregistrer(false); }}>
      {r.champs.map((c) => <Saisie key={c.id} c={c} v={v[c.id] ?? ''} set={(t) => setV((a) => ({ ...a, [c.id]: t }))} s={s} />)}
      {f?.signee && <Ligne nom="Pourquoi cette correction ?"><input required value={motif} onChange={(x) => setMotif(x.target.value)} /></Ligne>}
      {m.length > 0 && <div className="bandeau conditions"><strong>Avant de signer</strong><ul>{m.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      <div className="actions"><button type="button" className="btn principal" disabled={m.length > 0 || (!!f?.signee && !motif.trim())} onClick={() => enregistrer(true)}>Signer : {s.moi}</button>{!f?.signee && <button className="btn">Garder sans signer</button>}<button type="button" className="btn" onClick={() => neuve ? aller(`r/${r.id}`) : setEdition(false)}>Annuler</button></div></form>
      : <><dl className="large">{cs.map((c) => <div key={c.id}><dt>{c.nom}</dt><dd>{c.type === 'fichier' && f!.valeurs[c.id] ? <Fichier v={f!.valeurs[c.id]} /> : afficher(c, f!.valeurs[c.id], s) || <span className="vide">Non rempli</span>}</dd></div>)}</dl>{!f!.signee && <div className="actions"><button className="btn principal" disabled={m.length > 0} onClick={() => enregistrer(true)}>Signer : {s.moi}</button><span className="aide">{m.join(' ')}</span></div>}</>}</Bloc>
    {!!f?.corrections.length && <Bloc titre="Versions précédentes"><ul className="points">{f.corrections.map((c, i) => <li key={i}>Signée par {c.par} le {lisible(c.date)}, corrigée : {c.motif} <button className="lien" onClick={() => setVoir(i)}>Voir</button></li>)}</ul></Bloc>}
    {ancienne && <Fenetre titre="Version précédente" fermer={() => setVoir(null)}><dl>{(ancienne.champs ?? r.champs).map((c) => <Couple key={c.id} a={c.nom} b={afficher(c, ancienne.valeurs[c.id], s)} />)}</dl></Fenetre>}
  </Page>;
}
const Couple = ({ a, b }: { a: string; b: string }) => <><dt>{a}</dt><dd>{b}</dd></>;
export function numeroProbleme(s: Etat) { return `P-${String(Math.max(0, ...s.problemes.map((p) => Number(p.id.slice(2)) || 0)) + 1).padStart(3, '0')}`; }

export function Saisie({ c, v, set, s }: { c: Champ; v: string; set: (t: string) => void; s: Etat }) {
  const nom = c.nom + (c.requis ? '' : ' (facultatif)'); const actif = (x: { id: string; archive?: boolean }) => !x.archive || x.id === v; const aide = c.aide && <small>{c.aide}</small>;
  const choix = (o: [string, string][]) => <Ligne nom={nom}><select value={v} onChange={(e) => set(e.target.value)}><option value="">Choisir…</option>{o.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>{aide}</Ligne>;
  const radios = (o: string[]) => <fieldset className="choix"><legend>{nom}</legend>{o.map((x) => <label key={x}><input type="radio" name={c.id} checked={v === x} onChange={() => set(x)} />{x}</label>)}</fieldset>;
  switch (c.type) {
    case 'long': return <Ligne nom={nom}><textarea value={v} onChange={(e) => set(e.target.value)} /></Ligne>;
    case 'choix': return choix((c.options ?? []).map((x) => [x, x]));
    case 'oui': return radios(['Oui', 'Non']);
    case 'note': return radios(['1', '2', '3', '4']);
    case 'client': return choix(s.clients.filter(actif).map((x) => [x.id, x.nom]));
    case 'fournisseur': return choix(s.fournisseurs.filter(actif).map((x) => [x.id, x.nom]));
    case 'produit': return choix(s.produits.filter(actif).map((x) => [x.id, x.nom]));
    case 'lot': return choix(s.lots.map((x) => [x.numero, x.numero]));
    case 'livraison': return choix(s.livraisons.map((x) => [x.id, `${x.id}, lot ${x.lot}`]));
    case 'personne': return choix(s.equipe.map((x) => [x.id, x.nom]));
    case 'programme': return choix(s.fiches.filter((x) => x.registre === 'programmes').map((x) => [x.id, x.valeurs.titre]));
    case 'personnes': { const l = listeDe(v); return <fieldset className="choix"><legend>{nom}</legend>{s.equipe.map((p) => <label key={p.id}><input type="checkbox" checked={l.includes(p.id)} onChange={(e) => set((e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)).join('|'))} />{p.nom}</label>)}</fieldset>; }
    case 'fichier': return <div className="champ"><span>{nom}</span><ChoisirFichier nom={nom} v={v} set={set} /></div>;
    default: return <Ligne nom={nom}><input type={c.type === 'date' ? 'date' : 'text'} inputMode={c.type === 'nombre' ? 'decimal' : undefined} value={v} onChange={(e) => set(e.target.value)} />{aide}</Ligne>;
  }
}

/** Dans un dossier : tous les enregistrements qui s'y rapportent. */
export function FichesLiees({ type, id }: { type: 'client' | 'fournisseur' | 'produit'; id: string }) {
  const s = useEtat(); const lots = s.lots.filter((l) => (type === 'produit' ? l.produitId : type === 'fournisseur' ? l.fournisseurId : '') === id).map((l) => l.numero);
  const l = s.fiches.flatMap((f) => { const r = registres().find((x) => x.id === f.registre); if (!r) return []; return r.champs.some((c) => (c.type === type && f.valeurs[c.id] === id) || (c.type === 'lot' && lots.includes(f.valeurs[c.id]))) ? [{ f, r }] : []; });
  return <Bloc titre="Enregistrements liés" aide="Rattachés automatiquement à ce dossier.">{l.length ? <table><tbody>{l.map(({ f, r }) => { const e = r.etat?.(f.valeurs, s); return <tr key={f.id}><td><a href={`#/r/${r.id}/${f.id}`}>{r.titre}</a></td><td>{titreDe(r, f, s)}</td><td>{lisible(f.valeurs.date ?? f.valeurs.recu ?? f.creee)}</td><td>{e && <Pastille ton={e[0]}>{e[1]}</Pastille>}</td></tr>; })}</tbody></table> : <p className="vide">Aucun pour l’instant.</p>}</Bloc>;
}
