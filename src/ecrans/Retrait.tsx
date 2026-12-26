import { useState } from 'react';
import { modifier, uid, useEtat } from '../magasin';
import { bilan, clientsDuLot, masquer } from '../metier/regles';
import type { Retrait as T } from '../metier/types';
import { aller, Bloc, Champ, Page, Pastille } from '../ui';

const heure = (t: string) => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function Retrait({ lot: demande }: { lot?: string }) {
  const s = useEtat(); const enCours = s.retraits.find((r) => !r.fin);
  if (enCours) return <Suivi r={enCours} />;
  return <Choix lot={demande} />;
}
function Choix({ lot: init }: { lot?: string }) {
  const s = useEtat(); const [num, setNum] = useState(s.lots.some((l) => l.numero === init) ? init! : ''); const [motif, setMotif] = useState('');
  const lot = s.lots.find((l) => l.numero === num); const p = s.produits.find((x) => x.id === lot?.produitId); const cs = lot ? clientsDuLot(lot.numero, s.livraisons) : []; const b = lot && bilan(lot, s.livraisons);
  const lancer = (exercice: boolean) => { modifier((e) => { e.retraits.push({ id: uid(), lot: num, exercice, motif, debut: new Date().toISOString(), etapes: e.etapesRetrait.filter((x) => x.trim()).map((texte) => ({ texte })), retrouve: {} }); }); aller('retrait'); };
  return <Page titre="Retrait ou rappel" sous="Choisissez le lot : les clients et les quantités apparaissent aussitôt."><Bloc><div className="etroit"><Champ nom="Lot"><select value={num} onChange={(e) => setNum(e.target.value)}><option value="">Choisir…</option>{s.lots.map((l) => <option key={l.numero} value={l.numero}>{l.numero}, {s.produits.find((x) => x.id === l.produitId)?.nom}</option>)}</select></Champ></div></Bloc>
    {lot && b && <><Bloc titre="Où est le produit ?"><div className="bilan"><div><small>Acheté</small>{b.achete}</div><div><small>Livré</small>{b.livre}</div><div><small>En entrepôt</small>{b.stock}</div><div className={b.ecart ? 'ecart' : ''}><small>À expliquer</small>{b.ecart}</div><div><small>Retrouvé</small>{b.pourcent} %</div></div>
      <table><thead><tr><th>Client</th><th className="nombre">{p?.unite}</th><th>Livraisons</th></tr></thead><tbody>{cs.map((c) => <tr key={c.clientId}><td>{s.clients.find((x) => x.id === c.clientId)?.nom}</td><td className="nombre">{c.quantite}</td><td>{c.livraisons.map((l) => l.id).join(', ')}</td></tr>)}</tbody></table></Bloc>
      <Bloc titre="Lancer"><Champ nom="Pourquoi ?"><input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : corps étranger signalé par un client" /></Champ><div className="actions"><button className="btn" disabled={!motif.trim()} onClick={() => lancer(true)}>Faire un exercice</button><button className="btn danger" disabled={!motif.trim()} onClick={() => lancer(false)}>Lancer un vrai retrait</button></div></Bloc></>}
    {s.retraits.length > 0 && <Bloc titre="Déjà faits"><ul className="points">{s.retraits.map((r) => <li key={r.id}>{heure(r.debut)} · lot {r.lot} · {r.exercice ? 'exercice' : 'réel'} · {r.motif}</li>)}</ul></Bloc>}
  </Page>;
}
function Suivi({ r }: { r: T }) {
  const s = useEtat(); const lot = s.lots.find((l) => l.numero === r.lot)!; const p = s.produits.find((x) => x.id === lot.produitId)!; const f = s.fournisseurs.find((x) => x.id === lot.fournisseurId)!; const cs = clientsDuLot(r.lot, s.livraisons);
  const maj = (g: (x: T) => void) => modifier((e) => g(e.retraits.find((x) => x.id === r.id)!)); const total = cs.reduce((t, c) => t + (r.retrouve[c.clientId] ?? 0), 0); const livre = cs.reduce((t, c) => t + c.quantite, 0);
  const message = masquer(`${r.exercice ? 'EXERCICE, AUCUNE ACTION RÉELLE. ' : ''}Bonjour, nous retirons du marché : ${p.nom}, lot ${r.lot}. Motif : ${r.motif}. Merci de bloquer le stock, d’arrêter la vente et de nous donner la quantité restante.`, [f.nom], 'notre fournisseur');
  return <Page titre={`${r.exercice ? 'Exercice de retrait' : 'Retrait en cours'} : lot ${r.lot}`} sous={`${p.nom} · ${r.motif} · commencé le ${heure(r.debut)}`} actions={<Pastille ton={r.exercice ? 'neutre' : 'danger'}>{r.exercice ? 'Exercice' : 'Réel'}</Pastille>}>
    <div className="deux"><Bloc titre="Étapes"><ol className="etapes">{r.etapes.map((e, i) => <li key={e.texte} className={e.faite ? 'faite' : ''}><label className="case"><input type="checkbox" checked={!!e.faite} onChange={(x) => maj((y) => { y.etapes[i].faite = x.target.checked ? new Date().toISOString() : undefined; })} /><span>{e.texte}{e.faite && <small>{heure(e.faite)}</small>}</span></label></li>)}</ol></Bloc>
      <div><Bloc titre="Équipe de crise"><table><tbody>{s.equipe.map((x) => <tr key={x.id}><td>{x.role}</td><td>{x.nom}<small>remplaçant : {x.suppleant}</small></td><td>{x.tel}</td></tr>)}</tbody></table></Bloc><Bloc titre="Fournisseur"><p>{f.nom} · {f.contact.nom} · <strong>{f.contact.urgence || `${f.contact.tel} (pas de numéro d’urgence)`}</strong></p></Bloc></div></div>
    <Bloc titre="Clients à prévenir" droite={<strong>{total} retrouvés sur {livre}</strong>}><table><thead><tr><th>Client</th><th>Numéro d’urgence</th><th className="nombre">Livré</th><th>Retrouvé</th></tr></thead><tbody>{cs.map((c) => { const x = s.clients.find((y) => y.id === c.clientId)!; return <tr key={x.id}><td>{x.nom}<small>{x.contact.nom}</small></td><td>{x.contact.urgence || <>{x.contact.tel} <Pastille ton="attention">Bureau seulement</Pastille></>}</td><td className="nombre">{c.quantite}</td><td><input className="court" type="number" min={0} max={c.quantite} aria-label={`Quantité retrouvée, ${x.nom}`} value={r.retrouve[x.id] ?? ''} onChange={(e) => { const v = Math.max(0, Math.min(c.quantite, Number(e.target.value))); maj((y) => { y.retrouve[x.id] = v; }); }} /></td></tr>; })}</tbody></table><h3>Message prêt</h3><textarea className="message petit" readOnly value={message} /></Bloc>
    <div className="actions"><button className="btn principal" onClick={() => { maj((x) => { x.fin = new Date().toISOString(); }); }}>Terminer et garder le compte rendu</button>{r.etapes.some((e) => !e.faite) && <span className="aide">Des étapes ne sont pas cochées.</span>}</div>
  </Page>;
}
