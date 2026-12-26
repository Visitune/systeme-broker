import { useState } from 'react';
import { ArrowRight, FileText } from 'lucide-react';
import { BoutonFichier, Fichier } from '../fichiers';
import { Archiver, EditerClient, EditerDemande, EditerLivraison, EditerProduit, EditerSpec } from './Editer';
import { modifier, useEtat } from '../magasin';
import { FichesLiees } from './Registre';
import { Avance, Barres, Tuiles } from '../graphiques';
import { actifs, chiffres } from '../metier/fournisseurs';
import { avancees, piecesLivraison, tendances } from '../metier/suivi';
import { sansObjet } from './Lot';
import { demandesClients } from '../metier/enchainements';
import { aujourdhui, bilan, lisible, statutDate } from '../metier/regles';
import { echapper, imprimerHTML } from '../outils/impression';
import { besoinsDe, competence, enVigueur, toutAFaire } from '../metier/systeme';
import { aller, Bloc, OngletsDe, Page, Pastille } from '../ui';

export const Archives = ({ vu, set, n }: { vu: boolean; set: (b: boolean) => void; n: number }) => n ? <label className="case"><input type="checkbox" checked={vu} onChange={(e) => set(e.target.checked)} />Voir aussi {n} dossier(s) archivé(s)</label> : null;

export function Accueil() {
  const s = useEtat();
  const [qui, setQui] = useState('');
  const taches = toutAFaire(s);
  const av = etatDuSysteme(s), fait = av.reduce((t, x) => t + x.fait, 0), total = av.reduce((t, x) => t + x.total, 0), c = chiffres(s);
  const roles = [...new Set(taches.map((t) => t.qui))];
  return (
    <Page titre="Accueil" sous={s.societe}>
      <div className="raccourcis">
        {[['Certificats', 'fournisseurs/certificats'], ['Spécifications', 'produits'], ['Livraisons et lots', 'lots'], ['Fiche de crise', 'crise'], ['Documents', 'documents'], ['Noter une réclamation', 'qualite/nouveau']].map(([t, r]) => <a key={r} href={`#/${r}`}>{t}<ArrowRight size={16} /></a>)}
      </div>
      <Tuiles l={[{ nom: 'Système rempli', valeur: `${total ? Math.round((fait / total) * 100) : 0} %`, detail: `${total - fait} point(s) à remplir`, lien: 'avancement' }, { nom: 'Pièces à obtenir', valeur: c.manquantes, detail: `de ${actifs(s).length} fournisseur(s)`, lien: 'fournisseurs/pieces' }, { nom: 'Certificats à renouveler', valeur: c.aRenouveler, detail: 'dans les 90 jours', lien: 'fournisseurs/certificats' }, { nom: 'Problèmes en cours', valeur: s.problemes.filter((p) => !p.clos).length, detail: `${s.problemes.flatMap((p) => p.actions).filter((a) => !a.faite && statutDate(a.pour) === 'depasse').length} action(s) en retard`, lien: 'qualite' }, { nom: 'Analyses à surveiller', valeur: tendances(s).filter((t) => t.ton !== 'ok').length, detail: 'proches de la limite ou en hausse', lien: 'r/analyses' }]} />
      <Bloc titre="À faire" aide="Calculé à partir des dossiers. Rien à tenir à jour ici." droite={<select aria-label="Filtrer par rôle" value={qui} onChange={(e) => setQui(e.target.value)}><option value="">Toute l’équipe</option>{roles.map((r) => <option key={r}>{r}</option>)}</select>}>
        <table className="cliquable"><thead><tr><th>Quoi</th><th>Pour quoi</th><th>Qui</th><th>Date</th></tr></thead><tbody>
          {taches.filter((t) => !qui || t.qui === qui).map((t, i) => <tr key={i} onClick={() => aller(t.lien)}><td><a href={`#/${t.lien}`}>{t.texte}</a></td><td>{t.detail}</td><td>{t.qui}</td><td className={statutDate(t.date) === 'depasse' ? 'retard' : ''}>{lisible(t.date)}</td></tr>)}
        </tbody></table>
      </Bloc>
    </Page>
  );
}

const etatDuSysteme = (s: ReturnType<typeof useEtat>) => { const c = chiffres(s); const f = s.equipe.flatMap((p) => besoinsDe(s, p).map((b) => competence(s, p.id, b).etat)); return avancees(s, { fournisseurs: [c.pieces - c.manquantes, c.pieces], documents: [s.documents.filter((d) => enVigueur(d)).length, s.documents.length], formations: [f.filter((x) => x === 'ok' || x === 'bientot').length, f.length] }); };
/** Ce qui est rempli et ce qui manque, partie par partie. */
export function Avancement() {
  const s = useEtat(); const l = etatDuSysteme(s);
  return <Page titre="Où en est le système" sous="Compté dans les dossiers. Une partie remplie n’est pas forcément bien remplie : une personne doit la relire." retour={['Accueil', '']}><Bloc titre="Par partie"><Barres max={100} unite="%" l={l.map((x) => ({ nom: x.titre, valeur: x.total ? Math.round((x.fait / x.total) * 100) : 0, detail: `${x.fait} sur ${x.total}`, lien: x.lien }))} /></Bloc>
    <Bloc titre="Ce qui manque">{l.filter((x) => x.reste.length).map((x) => <details key={x.titre} className="etape"><summary><strong>{x.titre}</strong> <Avance fait={x.fait} total={x.total} /> <span className="lien">Voir ce qui manque</span></summary><ul className="points">{x.reste.map((r) => <li key={r}>{r}</li>)}</ul><p><a href={`#/${x.lien}`}>Ouvrir</a></p></details>)}{l.every((x) => !x.reste.length) && <p className="vide">Rien.</p>}</Bloc></Page>;
}

export function Clients({ id }: { id?: string }) {
  const s = useEtat(); const [arch, setArch] = useState(false);
  const c = s.clients.find((x) => x.id === id);
  if (!c) return <Page titre="Clients" actions={<EditerClient />}><OngletsDe actif="clients" /><Bloc><table className="cliquable"><thead><tr><th>Client</th><th>Activité</th><th>Contact</th><th>Urgence, nuit et week-end</th></tr></thead><tbody>
    {s.clients.filter((x) => arch || !x.archive).map((x) => <tr key={x.id} onClick={() => aller(`clients/${x.id}`)}><td><a href={`#/clients/${x.id}`}>{x.nom}</a></td><td>{x.type}</td><td>{x.contact.nom}</td><td>{x.contact.urgence || <Pastille ton="attention">À demander</Pastille>}</td></tr>)}</tbody></table><Archives vu={arch} set={setArch} n={s.clients.filter((x) => x.archive).length} /></Bloc></Page>;
  const livs = s.livraisons.filter((l) => l.clientId === c.id);
  const accords = s.fournisseurs.flatMap((f) => f.accords.filter((a) => a.clientId === c.id).map((a) => ({ ...a, f })));
  return <Page titre={c.nom} sous={c.type} retour={['Clients', 'clients']} actions={<>{c.archive && <Pastille ton="neutre">Archivé</Pastille>}<EditerClient o={c} /><Archiver liste="clients" id={c.id} archive={c.archive} /></>}><div className="deux">
    <Bloc titre="Ce que ce client demande"><ul className="points">{c.exigences.map((e) => <li key={e}>{e}</li>)}</ul></Bloc>
    <Bloc titre="Analyses exigées" aide="Comparées au plan de contrôle. « Chaque lot » empêche de livrer ce client sans résultat." droite={<EditerDemande client={c} />}>{c.analyses?.length ? <table><tbody>{demandesClients({ ...s, clients: [{ ...c, archive: false }] }).map(({ d, plan, probleme }) => <tr key={d.id}><td>{d.parametre}<small>{s.produits.find((x) => x.id === d.produitId)?.nom}</small></td><td>{d.limite}<small>{d.rythme}</small></td><td>{probleme ? <Pastille ton="danger">{probleme}</Pastille> : <Pastille ton="ok">Au plan</Pastille>}</td><td className="reponse">{plan ? <a className="btn" href={`#/r/plan/${plan.id}`}>Voir le plan</a> : <button className="btn" onClick={() => aller(`r/plan/nouveau/${new URLSearchParams({ produit: d.produitId, parametre: d.parametre, client: c.id, limite: d.limite, rythme: d.rythme, ...(d.quantite ? { quantite: d.quantite } : {}), raison: `Exigé par ${c.nom}.` })}`)}>Mettre au plan</button>}<EditerDemande client={c} d={d} /><button className="btn" onClick={() => { if (confirm('Ce client ne demande plus cette analyse ?')) modifier((e) => { const y = e.clients.find((z) => z.id === c.id)!; y.analyses = y.analyses!.filter((z) => z.id !== d.id); }); }}>Retirer</button></td></tr>)}</tbody></table> : c.sansAnalyses ? <p>Ce client ne demande aucune analyse. Confirmé le {lisible(c.sansAnalyses.date)} par {c.sansAnalyses.par}.</p> : <p className="vide">À demander au client. <button className="btn" onClick={() => modifier((e) => { e.clients.find((z) => z.id === c.id)!.sansAnalyses = { date: aujourdhui(), par: e.moi }; })}>Il n’en demande aucune</button></p>}</Bloc>
    <Bloc titre="Contact"><dl><dt>{c.contact.role}</dt><dd>{c.contact.nom}</dd><dt>Téléphone</dt><dd>{c.contact.tel}</dd><dt>E-mail</dt><dd>{c.contact.email}</dd><dt>Urgence</dt><dd>{c.contact.urgence || <Pastille ton="attention">Numéro à demander</Pastille>}</dd></dl></Bloc>
    <Bloc titre="Accords écrits">{accords.length ? <ul className="points">{accords.map((a) => <li key={a.fichier}><FileText size={14} /> {a.fichier} · {a.f.nom} · {lisible(a.date)}</li>)}</ul> : <p className="vide">Aucun accord particulier.</p>}</Bloc>
    <Bloc titre="Dernières livraisons"><ul className="points">{livs.map((l) => <li key={l.id}><a href={`#/livraisons/${l.id}`}>{l.id}</a> · {lisible(l.date)} · lot <a href={`#/lots/${l.lot}`}>{l.lot}</a></li>)}</ul></Bloc>
  </div><FichesLiees type="client" id={c.id} /></Page>;
}

export function Produits({ id }: { id?: string }) {
  const s = useEtat(); const [arch, setArch] = useState(false);
  const [client, setClient] = useState(false); const [pour, setPour] = useState('');
  const p = s.produits.find((x) => x.id === id);
  if (!p) return <Page titre="Produits" actions={<EditerProduit />}><OngletsDe actif="produits" /><Bloc><table className="cliquable"><thead><tr><th>Produit</th><th>Marque</th><th>Origine</th><th>Fournisseur</th></tr></thead><tbody>
    {s.produits.filter((x) => arch || !x.archive).map((x) => <tr key={x.id} onClick={() => aller(`produits/${x.id}`)}><td><a href={`#/produits/${x.id}`}>{x.nom}</a></td><td>{x.marque}</td><td>{x.origine}</td><td>{s.fournisseurs.filter((f) => f.produits.includes(x.id)).map((f) => f.nom).join(', ')}</td></tr>)}</tbody></table><Archives vu={arch} set={setArch} n={s.produits.filter((x) => x.archive).length} /></Bloc></Page>;
  const x = p.parClient?.find((y) => `${y.clientId}|${y.fournisseurId}` === pour), v = x ?? { version: p.versionSpec, spec: p.spec }, anciennes = x ? x.anciennes : p.anciennesSpecs ?? []; const nomC = (i: string) => s.clients.find((y) => y.id === i)?.nom ?? '', nomF = (i: string) => s.fournisseurs.find((y) => y.id === i)?.nom ?? '';
  return <Page titre={p.nom} sous={`${p.marque} · ${p.origine}`} retour={['Produits', 'produits']} actions={<>{p.archive && <Pastille ton="neutre">Archivé</Pastille>}<button className="btn" onClick={() => imprimerHTML(`Spécification : ${p.nom}`, s.societe, `<table><tr><th>Point</th><th>${client ? 'Valeur' : 'Demande du client'}</th>${client ? '' : '<th>Accepté par le fournisseur</th>'}</tr>${v.spec.map((l) => `<tr><td>${echapper(l.libelle)}</td><td>${echapper(l.client)}</td>${client ? '' : `<td>${echapper(l.fournisseur)}</td>`}</tr>`).join('')}</table><p>Durée de vie : ${echapper(p.dureeVie)}. Origine : ${echapper(p.origine)}.</p>`, `version ${v.version}`)}>PDF</button><EditerProduit o={p} /><EditerSpec key={pour} p={p} pour={x} /><Archiver liste="produits" id={p.id} archive={p.archive} /></>}>
    {!!p.parClient?.length && <div className="etroit"><label className="champ"><span>Spécification pour</span><select value={x ? pour : ''} onChange={(e) => setPour(e.target.value)}><option value="">Base commune, version {p.versionSpec}</option>{p.parClient.map((y) => <option key={`${y.clientId}|${y.fournisseurId}`} value={`${y.clientId}|${y.fournisseurId}`}>{nomC(y.clientId)}, chez {nomF(y.fournisseurId)}, version {y.version}</option>)}</select></label></div>}
    <Bloc titre={`Spécification${x ? ` de ${nomC(x.clientId)}` : ''}, version ${v.version}`} aide={client ? 'Ce que le client reçoit : le fabricant n’y figure pas.' : 'Version interne : demande du client et engagement du fournisseur.'}
      droite={<div className="bascule"><button aria-pressed={!client} onClick={() => setClient(false)}>Interne</button><button aria-pressed={client} onClick={() => setClient(true)}>Version client</button></div>}>
      <table><thead><tr><th>Point</th><th>{client ? 'Valeur' : 'Demande du client'}</th>{!client && <th>Accepté par {s.fournisseurs.filter((f) => f.produits.includes(p.id)).map((f) => f.nom).join(', ')}</th>}</tr></thead><tbody>{v.spec.map((l) => <tr key={l.id}><td>{l.libelle}</td><td>{l.client}</td>{!client && <td>{l.fournisseur}{l.accord && <small>Accord du client le {lisible(l.accord.date)} <Fichier v={l.accord.fichier} /></small>}</td>}</tr>)}</tbody></table></Bloc>
    {!client && <><div className="deux"><Bloc titre="Fiche"><dl><dt>Responsabilité</dt><dd>{p.responsabilite === 'complete' ? 'Sous notre responsabilité : dossier complet' : 'Simple revente : dossier allégé'}</dd><dt>Durée de vie</dt><dd>{p.dureeVie}</dd><dt>Famille</dt><dd>{p.famille}</dd><dt>Type</dt><dd>{p.secteur ?? 'Aliment'}{p.froid && ', température dirigée'}</dd></dl></Bloc>
      <Bloc titre="Lots">{s.lots.filter((l) => l.produitId === p.id).map((l) => <p key={l.numero}><a href={`#/lots/${l.numero}`}>{l.numero}</a> · {l.achete} {p.unite} achetés, {bilan(l, s.livraisons).livre} livrés</p>)}{!s.lots.some((l) => l.produitId === p.id) && <p className="vide">Aucun lot.</p>}</Bloc></div>{!!anciennes.length && <Bloc titre="Anciennes spécifications">{[...anciennes].reverse().map((v) => <details key={v.version}><summary>Version {v.version}, remplacée le {lisible(v.date)} par {v.par} : {v.motif}</summary><table><tbody>{v.spec.map((l) => <tr key={l.id}><td>{l.libelle}</td><td>{l.client}</td><td>{l.fournisseur}</td></tr>)}</tbody></table></details>)}</Bloc>}<FichesLiees type="produit" id={p.id} /></>}
  </Page>;
}

export function Livraison({ id }: { id: string }) {
  const s = useEtat();
  const l = s.livraisons.find((x) => x.id === id);
  if (!l) return <Page titre="Livraison introuvable" retour={['Affaires et livraisons', 'affaires']}><p>Cette livraison n’existe pas.</p></Page>;
  const lot = s.lots.find((x) => x.numero === l.lot)!; const p = s.produits.find((x) => x.id === lot.produitId)!;
  const f = s.fournisseurs.find((x) => x.id === lot.fournisseurId)!; const c = s.clients.find((x) => x.id === l.clientId)!; const t = s.fournisseurs.find((x) => x.id === l.transporteurId)!;
  return <Page titre={`Livraison ${l.id}`} sous={`${lisible(l.date)} · ${l.quantite} ${p.unite}`} retour={['Affaires et livraisons', 'affaires']} actions={<EditerLivraison o={l} />}>
    {l.exception && <p className="bandeau conditions"><strong>Exception écrite par {l.exception.par} le {lisible(l.exception.date)}.</strong> {l.exception.regles.join(' ')} Raison : {l.exception.motif}</p>}
    <div className="chaine">{[['Fournisseur', f.nom, `fournisseurs/${f.id}`], ['Produit', p.nom, `produits/${p.id}`], ['Lot', lot.numero, `lots/${lot.numero}`], ['Transport', t.nom, `fournisseurs/${t.id}`], ['Client', c.nom, `clients/${c.id}`]].map(([a, b, r]) => <a key={a} href={`#/${r}`}><small>{a}</small>{b}</a>)}</div>
    <Bloc titre="Pièces de la livraison" aide="La liste dépend de l’origine et de la température. Elle se modifie dans les réglages."><ul className="pieces">{piecesLivraison(l, s).map(({ nom, etat }) => <li key={nom}><FileText size={16} /><span>{nom}{l.fichiers?.[nom] && <small><Fichier v={l.fichiers[nom]} /></small>}</span>{etat === 'classee' ? <Pastille ton="ok">Classée</Pastille> : etat === 'sans-objet' ? <Pastille ton="neutre">Sans objet</Pastille> : <><button className="btn" onClick={() => sansObjet(l.id, nom)}>Sans objet</button><BoutonFichier set={(v) => modifier((e) => { const y = e.livraisons.find((z) => z.id === l.id)!; y.pieces.push(nom); (y.fichiers ??= {})[nom] = v; })}>Classer</BoutonFichier></>}</li>)}</ul></Bloc>
    <Bloc titre="Transport" droite={<a className="btn" href={`#/r/transports/nouveau/livraison=${l.id}&fournisseur=${t.id}`}>Contrôler le transport</a>}><dl><dt>Références</dt><dd>{l.references || <span className="vide">À noter</span>}</dd><dt>Scellé</dt><dd>{l.scelle || <span className="vide">À noter</span>}</dd><dt>Contrôle</dt><dd>{s.fiches.filter((x) => x.registre === 'transports' && x.valeurs.livraison === l.id).map((x) => <a key={x.id} href={`#/r/transports/${x.id}`}>Fait le {lisible(x.valeurs.date)}, température {x.valeurs.temperature}</a>)}</dd></dl></Bloc>
  </Page>;
}

