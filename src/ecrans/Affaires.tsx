import { useState } from 'react';
import { Check } from 'lucide-react';
import { EditerLigne, EditerLivraison, NouvelleAffaire } from './Editer';
import { modifier, useEtat } from '../magasin';
import { aujourdhui, estEcart, lisible, masquer, peutFournir, resteAFaire } from '../metier/regles';
import type { Affaire as A, EtatLigne } from '../metier/types';
import { aller, Bloc, Fenetre, Journal, OngletsDe, Page, Pastille, type Ton } from '../ui';

export function Affaires() {
  const s = useEtat();
  return <Page titre="Affaires et livraisons" actions={<><NouvelleAffaire /><EditerLivraison /></>}><OngletsDe actif="affaires" />
    <Bloc titre="Affaires" aide="Seulement pour du nouveau ou un changement. Les commandes habituelles n’en ont pas besoin."><table className="cliquable"><thead><tr><th>Affaire</th><th>Client</th><th>Produit</th><th>Ouverte</th><th>État</th></tr></thead><tbody>{s.affaires.map((a) => <tr key={a.id} onClick={() => aller(`affaires/${a.id}`)}><td><a href={`#/affaires/${a.id}`}>{a.titre}</a></td><td>{s.clients.find((c) => c.id === a.clientId)?.nom}</td><td>{s.produits.find((p) => p.id === a.produitId)?.nom}</td><td>{lisible(a.ouverte)}</td><td>{a.validee ? <Pastille ton="ok">Validée</Pastille> : <Pastille ton="attention">En cours</Pastille>}</td></tr>)}</tbody></table></Bloc>
    <Bloc titre="Livraisons" aide="Un lot, un client, une quantité, et les pièces."><table className="cliquable"><thead><tr><th>Livraison</th><th>Date</th><th>Client</th><th>Lot</th><th className="nombre">Quantité</th></tr></thead><tbody>{[...s.livraisons].sort((a, b) => b.date.localeCompare(a.date)).map((l) => <tr key={l.id} onClick={() => aller(`livraisons/${l.id}`)}><td><a href={`#/livraisons/${l.id}`}>{l.id}</a></td><td>{lisible(l.date)}</td><td>{s.clients.find((c) => c.id === l.clientId)?.nom}</td><td>{l.lot}</td><td className="nombre">{l.quantite}</td></tr>)}</tbody></table></Bloc>
  </Page>;
}

const ETATS: Record<EtatLigne, [Ton, string]> = { 'a-transmettre': ['danger', 'Pas encore transmis'], transmis: ['attention', 'Réponse attendue'], accepte: ['ok', 'Accepté'], refuse: ['danger', 'Refusé'], derogation: ['ok', 'Accord du client'] };

export function Affaire({ id }: { id: string }) {
  const s = useEtat(); const a = s.affaires.find((x) => x.id === id);
  const [envoi, setEnvoi] = useState(false);
  if (!a) return <Page titre="Affaire introuvable" retour={['Affaires', 'affaires']}><p>Cette affaire n’existe pas.</p></Page>;
  const client = s.clients.find((c) => c.id === a.clientId)!; const f = s.fournisseurs.find((x) => x.id === a.fournisseurId)!; const p = s.produits.find((x) => x.id === a.produitId)!;
  const droit = peutFournir(f, p.id, client.id); const reste = resteAFaire(a, droit.ok);
  const maj = (g: (x: A) => void, texte?: string) => modifier((e) => { const x = e.affaires.find((y) => y.id === id)!; g(x); if (texte) x.journal.push({ date: aujourdhui(), qui: e.moi, texte }); });
  const aEnvoyer = a.lignes.filter((l) => estEcart(l.demande, l.actuel) && l.etat === 'a-transmettre');
  const message = masquer(`Bonjour ${f.contact.nom},\n\n${client.nom} fait évoluer sa demande pour : ${p.nom}.\n\n${aEnvoyer.map((l) => `- ${l.libelle} : ${l.demande} (aujourd’hui : ${l.actuel || 'non précisé'})`).join('\n')}\n\nMerci de confirmer par écrit chaque point, et la date du premier lot concerné.\n\n${s.moi}`, [client.nom], 'Notre client');
  const valider = () => modifier((e) => {
    const x = e.affaires.find((y) => y.id === id)!; const pr = e.produits.find((y) => y.id === x.produitId)!;
    (pr.anciennesSpecs ??= []).push({ version: pr.versionSpec, date: aujourdhui(), par: e.moi, motif: x.titre, spec: structuredClone(pr.spec) });
    for (const l of x.lignes) { if (!pr.spec.some((y) => y.id === l.id) && l.etat === 'accepte') { pr.spec.push({ id: l.id, libelle: l.libelle, client: l.demande, fournisseur: l.demande }); continue; } const sp = pr.spec.find((y) => y.id === l.id); if (!sp || !estEcart(l.demande, l.actuel)) continue; if (l.etat === 'accepte') { sp.client = l.demande; sp.fournisseur = l.demande; } }
    pr.versionSpec++; x.validee = aujourdhui(); x.journal.push({ date: aujourdhui(), qui: e.moi, texte: `Affaire validée. Spécification ${pr.nom} : version ${pr.versionSpec}.` });
  });
  return <Page titre={a.titre} sous={a.motif} retour={['Affaires et livraisons', 'affaires']} actions={a.validee ? <Pastille ton="ok">Validée le {lisible(a.validee)}</Pastille> : undefined}>
    <div className="chaine"><a href={`#/clients/${client.id}`}><small>Client</small>{client.nom}</a><a href={`#/produits/${p.id}`}><small>Produit</small>{p.nom}</a><a href={`#/fournisseurs/${f.id}`}><small>Fournisseur</small>{f.nom}</a></div>
    <Bloc titre="Peut-on répondre à la demande ?"><div className="cases">{a.faisabilite.map((q, i) => <label key={q.question} className="case"><input type="checkbox" disabled={!!a.validee} checked={q.ok} onChange={(e) => maj((x) => { x.faisabilite[i].ok = e.target.checked; })} />{q.question}</label>)}</div>
      <p className={`bandeau ${droit.ok ? 'approuve' : 'bloque'}`}><strong>{droit.ok ? 'Ce fournisseur peut livrer.' : 'Ce fournisseur ne peut pas livrer.'}</strong> {droit.raison}</p></Bloc>
    <Bloc titre="Ce que le client demande, ce que le fournisseur a accepté" aide="Les écarts sont en haut. Chacun doit être transmis, puis accepté par écrit." droite={!a.validee && <button className="btn principal" disabled={!aEnvoyer.length} onClick={() => setEnvoi(true)}>Préparer l’envoi au fournisseur</button>}>
      <table><thead><tr><th>Point</th><th>Demande du client</th><th>Accepté aujourd’hui</th><th>État</th><th>Réponse</th></tr></thead><tbody>
        {[...a.lignes].sort((x, y) => Number(estEcart(y.demande, y.actuel)) - Number(estEcart(x.demande, x.actuel))).map((l) => { const ec = estEcart(l.demande, l.actuel); const set = (etat: EtatLigne, t: string) => maj((x) => { x.lignes.find((y) => y.id === l.id)!.etat = etat; }, `${l.libelle} : ${t}`);
          return <tr key={l.id} className={ec ? 'ecart' : ''}><td>{l.libelle}</td><td>{l.demande}</td><td>{l.actuel}</td><td>{ec ? <Pastille ton={ETATS[l.etat][0]}>{ETATS[l.etat][1]}</Pastille> : <Pastille ton="ok">Identique</Pastille>}</td>
            <td className="reponse">{!a.validee && <EditerLigne a={a} id={l.id} />}{ec && !a.validee && l.etat === 'transmis' && <><button className="btn" onClick={() => set('accepte', 'accepté par écrit par le fournisseur')}>Accepté</button><button className="btn" onClick={() => set('refuse', 'refusé par le fournisseur')}>Refusé</button></>}{ec && l.etat === 'refuse' && <button className="btn" onClick={() => set('derogation', 'le client accepte par écrit de garder la valeur actuelle')}>Accord écrit du client reçu</button>}</td></tr>; })}
      </tbody></table>{!a.validee && <EditerLigne a={a} />}</Bloc>
    {!a.validee && <Bloc titre="Validation">{reste.length ? <><p>Il reste :</p><ul className="points">{reste.map((r) => <li key={r}>{r}</li>)}</ul></> : <p><Check size={16} /> Tout est réglé. La spécification du produit sera mise à jour.</p>}<button className="btn principal" disabled={reste.length > 0} onClick={valider}>Valider l’affaire</button></Bloc>}
    <Bloc titre="Échanges"><Journal traces={a.journal} noter={(t) => maj(() => {}, t)} /></Bloc>
    {envoi && <Fenetre titre={`Message pour ${f.nom}`} fermer={() => setEnvoi(false)}><p className="aide">Le nom du client a été retiré. À copier dans votre messagerie : l’application n’envoie rien.</p><textarea className="message" readOnly value={message} /><div className="actions"><button className="btn" onClick={() => void navigator.clipboard?.writeText(message)}>Copier</button><button className="btn principal" onClick={() => { const n = aEnvoyer.map((l) => l.id); maj((x) => x.lignes.forEach((l) => { if (n.includes(l.id)) l.etat = 'transmis'; }), `${n.length} demande(s) transmise(s) à ${f.nom}.`); setEnvoi(false); }}>C’est envoyé</button></div></Fenetre>}
  </Page>;
}
