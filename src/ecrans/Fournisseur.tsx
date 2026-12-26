import { useState } from 'react';
import { Barres, Tuiles } from '../graphiques';
import { ChoisirFichier, Fichier } from '../fichiers';
import { Archiver, EditerFournisseur, EditerSites } from './Editer';
import { modifier, uid, useEtat } from '../magasin';
import { aDemander, avancement, decisionASuivre, evaluations, faits, indices, PIECE_VALABLE, piecesDe, risqueGlobal, rythmeEvaluation, statutPiece } from '../metier/fournisseurs';
import { aujourdhui, certificatValable, dansNJours, lisible, peutFournir, statutFournisseur } from '../metier/regles';
import type { Certificat, Etat, Fournisseur as F } from '../metier/types';
import { nomFichier, registre } from '../metier/registres';
import { echapper as h, imprimerHTML } from '../outils/impression';
import { AjouterPiece, Demande, Depot, ETAT_PIECE, FPiece, majFournisseur, PastillePiece } from './Pieces';
import { FichesLiees, titreDe } from './Registre';
import { Bloc, Champ, Fenetre, Journal, Page, Pastille, PastilleDate, PastilleFournisseur, type Ton } from '../ui';

const TON: Record<string, Ton> = { Faible: 'ok', Moyen: 'attention', Élevé: 'danger' };
export function Fournisseur({ id }: { id: string }) {
  const s = useEtat();
  const f = s.fournisseurs.find((x) => x.id === id);
  const [ouvert, setOuvert] = useState<'accord' | 'decision' | 'risques' | null>(null); const [cert, setCert] = useState<Certificat | 'neuf' | null>(null); const [piece, setPiece] = useState('');
  if (!f) return <Page titre="Fournisseur introuvable" retour={['Fournisseurs', 'fournisseurs']}><p>Ce dossier n’existe pas.</p></Page>;
  const st = statutFournisseur(f); const maj = (g: (x: F) => void, texte: string) => majFournisseur(id, g, texte);
  const ps = piecesDe(f, s), av = avancement(f, s), fa = faits(f, s), ev = evaluations(f, s), rg = risqueGlobal(f), suivre = decisionASuivre(f, s), dem = aDemander(f, s); const produit = (p: string) => s.produits.find((x) => x.id === p)?.nom ?? '';
  return (
    <Page titre={f.nom} retour={['Fournisseurs', 'fournisseurs']} sous={`${f.type} · ${f.pays}`} actions={<><PastilleFournisseur statut={st.statut} /><button className="btn" onClick={() => setOuvert('decision')}>Changer la décision</button><button className="btn" onClick={() => imprimerHTML(`Dossier : ${f.nom}`, s.societe, dossier(s, f), `${f.type} · ${f.pays}`)}>Dossier en PDF</button><EditerFournisseur o={f} /><Archiver liste="fournisseurs" id={f.id} archive={f.archive} /></>}>
      <p className={`bandeau ${st.statut}`}><strong>{lisible(f.decision.date)}, {f.decision.par}.</strong> {st.raison}</p>
      {suivre && <p className="bandeau bloque"><strong>{suivre}</strong> La décision du dossier n’a pas encore changé.</p>}
      <Tuiles l={[{ nom: 'Dossier complet', valeur: `${av.pourcent} %`, detail: `${av.bon} pièce(s) valable(s) sur ${av.total}` }, { nom: 'Risque le plus fort', valeur: rg ?? 'À évaluer', detail: `Évaluer tous les ${rythmeEvaluation(f)} mois` }, { nom: 'Dernière évaluation', valeur: ev.length ? `${ev.at(-1)!.score} %` : 'Aucune', detail: ev.length ? `${ev.at(-1)!.decision}, ${lisible(ev.at(-1)!.date)}` : 'À faire', lien: ev.length ? `r/evaluations/${ev.at(-1)!.id}` : `r/evaluations/nouveau/fournisseur=${f.id}` }, { nom: 'Sur douze mois', valeur: `${fa.problemes} problème(s)`, detail: `${fa.livraisons} livraison(s), ${fa.analyses} analyse(s)` }]} />
      {f.produits.length > 0 && <Bloc titre="Peut-il livrer ?" aide="Réponse par produit et par client, d’après les certificats et les accords.">
        <table><thead><tr><th>Produit</th><th>Client</th><th>Réponse</th><th>Pourquoi</th></tr></thead><tbody>
          {f.produits.flatMap((pid) => s.clients.filter((c) => !c.archive).map((c) => { const r = peutFournir(f, pid, c.id); return <tr key={pid + c.id}><td>{produit(pid)}</td><td>{c.nom}</td><td><Pastille ton={r.ok ? 'ok' : 'danger'}>{r.ok ? 'Oui' : 'Non'}</Pastille></td><td>{r.raison}</td></tr>; }))}
        </tbody></table></Bloc>}
      <Bloc titre="Pièces du dossier" aide="La liste suit l’activité, les produits, le pays et les risques. Cliquez une pièce pour la vérifier." droite={<div className="actions"><Demande f={f} /><AjouterPiece f={f} /></div>}>
        <Depot f={f} />
        <table><thead><tr><th>Pièce</th><th>État</th><th>Fichier</th><th>Valable jusqu’au</th><th /></tr></thead><tbody>{ps.map((p) => { const q = statutPiece(p); return <tr key={p.nom}><td><button className="lien" onClick={() => setPiece(p.nom)}>{p.nom}</button><small>{p.sansObjet ?? (p.avis && !p.avis.ok ? p.avis.note : p.pourquoi)}</small></td><td><PastillePiece s={q} />{p.demandee && <small>Demandée le {lisible(p.demandee)}</small>}</td><td>{p.date ? <><Fichier v={p.fichier} /><small>Reçu le {lisible(p.date)}</small></> : ''}</td><td>{p.date && !p.sansObjet && (p.expire ? lisible(p.expire) : 'Sans limite')}</td><td><button className="btn" onClick={() => setPiece(p.nom)}>{q === 'a-verifier' ? 'Vérifier' : p.date || p.sansObjet ? 'Ouvrir' : 'Classer la pièce'}</button></td></tr>; })}</tbody></table>
        {dem.urgence && <p className="aide pied">Le numéro d’urgence de ce fournisseur manque aussi : il est ajouté à la demande.</p>}</Bloc>
      <Bloc titre="Certificats" droite={<button className="btn" onClick={() => setCert('neuf')}>Ajouter un certificat</button>}>
        {f.certificats.length ? <table><thead><tr><th>Référentiel</th><th>Ce qu’il couvre</th><th>Vérifié auprès de l’organisme</th><th>Échéance</th><th /></tr></thead><tbody>{[...f.certificats].sort((a, b) => b.echeance.localeCompare(a.echeance)).map((c) => <tr key={c.id}><td><strong>{c.referentiel}</strong><small>{[c.organisme, c.numero].filter(Boolean).join(', ')}</small>{!c.reconnu && <Pastille ton="attention">Non reconnu</Pastille>}{c.suspendu && <Pastille ton="danger">Suspendu ou retiré</Pastille>}</td><td>{c.couvre.map(produit).join(', ') || (f.produits.length ? 'Aucun de nos produits' : 'Prestation de service')}<small>{[c.site, c.perimetre].filter(Boolean).join(' : ')}</small></td><td>{c.verifie ? <>{lisible(c.verifie.date)}<small>{c.verifie.ou}, {c.verifie.par}</small></> : <Pastille ton="attention">À vérifier</Pastille>}</td><td><PastilleDate date={c.echeance} /><small><Fichier v={c.fichier} /></small></td><td><button className="btn" onClick={() => setCert(c)}>Ouvrir</button></td></tr>)}</tbody></table> : <p className="vide">Aucun certificat.{f.type === 'Fabricant' && ' L’accord écrit du client est nécessaire pour chaque produit, avec un audit et des contrôles renforcés.'}</p>}</Bloc>
      <div className="deux">
        {f.type === 'Fabricant' && <Bloc titre="Accords écrits des clients" aide="Pour un produit sans certificat valable." droite={f.produits.length > 0 && <button className="btn" onClick={() => setOuvert('accord')}>Ajouter un accord</button>}>
          {f.accords.length ? <ul className="points">{f.accords.map((a) => <li key={a.fichier + a.date}>{s.clients.find((c) => c.id === a.clientId)?.nom}, {produit(a.produitId)}{a.fin && <> <PastilleDate date={a.fin} /></>}<small>{a.conditions && `${a.conditions} · `}<Fichier v={a.fichier} /> · signé le {lisible(a.date)}</small></li>)}</ul> : <p className="vide">Aucun.</p>}
        </Bloc>}
        <Bloc titre="Risques" aide={f.risquesVus ? `Revus le ${lisible(f.risquesVus.date)} par ${f.risquesVus.par}.` : undefined} droite={<button className="btn" onClick={() => setOuvert('risques')}>Évaluer</button>}><ul className="pieces">{f.risques.map((r) => <li key={r.nom}><span>{r.nom}<small>{r.motif}</small>{r.mesure && <small>Ce que nous faisons : {r.mesure}</small>}</span><Pastille ton={TON[r.niveau]}>{r.niveau}</Pastille></li>)}</ul></Bloc>
        <Bloc titre="Évaluations" aide="Total des notes, en pourcentage." droite={<a className="btn" href={`#/r/evaluations/nouveau/fournisseur=${f.id}`}>Évaluer maintenant</a>}>{ev.length ? <Barres max={100} unite="%" repere={{ nom: 'bonne note à partir d’ici', valeur: 80 }} l={ev.slice(-5).map((e) => ({ nom: lisible(e.date), valeur: e.score, detail: e.decision, lien: `r/evaluations/${e.id}` }))} /> : <p className="vide">Jamais évalué.</p>}</Bloc>
        <Bloc titre="Sites et contacts" droite={<EditerSites f={f} />}><dl><dt>{f.contact.role}</dt><dd>{f.contact.nom}</dd><dt>Téléphone</dt><dd>{f.contact.tel}</dd><dt>E-mail</dt><dd>{f.contact.email}</dd><dt>Urgence</dt><dd>{f.contact.urgence || <Pastille ton="attention">Numéro à demander</Pastille>}</dd></dl>{f.contacts?.map((c, i) => <p key={i} className="suite">{c.nom}, {c.role}<small>{[c.tel, c.email, c.urgence].filter(Boolean).join(' · ')}</small></p>)}{f.sites?.map((x, i) => <p key={i} className="suite"><strong>{x.nom}</strong><small>{[x.adresse, x.activite].filter(Boolean).join(' · ')}</small></p>)}</Bloc>
        <Bloc titre="Vie du dossier" aide={`${fa.lots} lot(s) acheté(s)`}><Journal traces={f.journal} noter={(t) => maj(() => {}, t)} /></Bloc>
      </div>
      <p className="actions"><a className="btn" href={`#/r/audits-fournisseurs/nouveau/fournisseur=${f.id}`}>Noter un audit chez lui</a><a className="btn" href={`#/r/changements/nouveau/fournisseur=${f.id}`}>Noter un changement annoncé</a><a className="btn" href={`#/r/malveillance/nouveau/fournisseur=${f.id}`}>Étudier la malveillance</a>{f.type === 'Fabricant' && <a className="btn" href={`#/r/fraude/nouveau/fournisseur=${f.id}`}>Étudier la fraude</a>}</p>
      <FichesLiees type="fournisseur" id={f.id} />
      {piece && <FPiece key={piece} f={f} nom={piece} fermer={() => setPiece('')} />}
      {cert && <FCertificat f={f} c={cert === 'neuf' ? undefined : cert} fermer={() => setCert(null)} />}
      {ouvert === 'accord' && <FAccord f={f} fermer={() => setOuvert(null)} ok={(g) => { maj(g, 'Accord écrit d’un client enregistré.'); setOuvert(null); }} />}
      {ouvert === 'risques' && <FRisques f={f} fermer={() => setOuvert(null)} />}
      {ouvert === 'decision' && <FDecision f={f} fermer={() => setOuvert(null)} ok={(g, t) => { maj(g, t); setOuvert(null); }} />}
    </Page>
  );
}

function FCertificat({ f, c, fermer }: { f: F; c?: Certificat; fermer: () => void }) {
  const s = useEtat(); const [x, setX] = useState<Certificat>(c ?? { id: uid(), referentiel: f.type === 'Laboratoire' ? 'ISO/IEC 17025' : f.type === 'Fabricant' ? 'IFS Food' : 'IFS Logistics', reconnu: true, couvre: [], echeance: dansNJours(365), fichier: '' }); const p = (y: Partial<Certificat>) => setX({ ...x, ...y }); const [ou, setOu] = useState(''); const [renouvele, setRen] = useState(false);
  const texte = (k: 'organisme' | 'numero' | 'site' | 'perimetre', nom: string) => <Champ nom={nom}><input value={x[k] ?? ''} onChange={(e) => p({ [k]: e.target.value })} /></Champ>;
  const enregistrer = () => { majFournisseur(f.id, (y) => { const i = y.certificats.findIndex((z) => z.id === x.id); if (i < 0) y.certificats.push(x); else y.certificats[i] = x; }, `${c && !renouvele ? 'Certificat modifié' : 'Certificat enregistré'} : ${x.referentiel}, jusqu’au ${lisible(x.echeance)}.`); fermer(); };
  return <Fenetre titre={renouvele ? 'Nouveau certificat' : 'Certificat'} fermer={fermer}><form onSubmit={(e) => { e.preventDefault(); enregistrer(); }}>
    {c && !renouvele && <p><button type="button" className="btn" onClick={() => { setRen(true); setX({ ...x, id: uid(), fichier: '', numero: '', emis: '', echeance: dansNJours(365), verifie: undefined, suspendu: undefined }); }}>Il a été renouvelé : saisir le nouveau</button></p>}
    <Champ nom="Référentiel"><select value={x.referentiel} onChange={(e) => p({ referentiel: e.target.value, reconnu: s.referentiels.find((r) => r.nom === e.target.value)?.reconnu ?? false })}>{[...new Set([...s.referentiels.map((r) => r.nom), x.referentiel])].map((r) => <option key={r}>{r}</option>)}</select>{!x.reconnu && <small>Ce référentiel ne remplace pas un certificat reconnu. L’accord écrit du client reste nécessaire.</small>}</Champ>
    <div className="deux serre"><Champ nom="Délivré le"><input type="date" value={x.emis ?? ''} onChange={(e) => p({ emis: e.target.value })} /></Champ><Champ nom="Valable jusqu’au"><input type="date" required value={x.echeance} onChange={(e) => p({ echeance: e.target.value })} /></Champ>{texte('organisme', 'Organisme certificateur')}{texte('numero', 'Numéro')}{texte('site', 'Site certifié')}{texte('perimetre', 'Périmètre écrit sur le certificat')}</div>
    {f.produits.length > 0 && <fieldset><legend>Nos produits réellement couverts par ce périmètre et ce site</legend>{f.produits.map((q) => <label key={q} className="case"><input type="checkbox" checked={x.couvre.includes(q)} onChange={(e) => p({ couvre: e.target.checked ? [...x.couvre, q] : x.couvre.filter((z) => z !== q) })} />{s.produits.find((z) => z.id === q)?.nom}</label>)}</fieldset>}
    <div className="champ"><span>Fichier</span><ChoisirFichier nom="Fichier" v={x.fichier} set={(v) => p({ fichier: v })} /></div>
    <h3>Est-il authentique ?</h3>{x.verifie ? <p>Vérifié le {lisible(x.verifie.date)} par {x.verifie.par} : {x.verifie.ou}. <button type="button" className="lien" onClick={() => p({ verifie: undefined })}>Annuler</button></p> : <div className="ligne-form"><input aria-label="Où l’avez-vous vérifié" placeholder="Base publique du référentiel, e-mail de l’organisme…" value={ou} onChange={(e) => setOu(e.target.value)} /><button type="button" className="btn" disabled={!ou.trim()} onClick={() => p({ verifie: { date: aujourdhui(), par: s.moi, ou: ou.trim() } })}>Vérifié</button></div>}
    <Champ nom="Suspendu ou retiré ? Dire pourquoi (sinon laisser vide)"><input value={x.suspendu ?? ''} onChange={(e) => p({ suspendu: e.target.value || undefined })} /></Champ>
    <button className="btn principal" disabled={!x.fichier}>Enregistrer</button>{!x.fichier && <span className="aide"> Joindre le fichier d’abord.</span>}</form></Fenetre>;
}
function FAccord({ f, fermer, ok }: { f: F; fermer: () => void; ok: (g: (x: F) => void) => void }) {
  const s = useEtat(); const [c, setC] = useState(s.clients.find((x) => !x.archive)?.id ?? ''); const [p, setP] = useState(f.produits[0]); const [fic, setFic] = useState(''); const [vu, setVu] = useState(false); const [fin, setFin] = useState(dansNJours(365)); const [cond, setCond] = useState('');
  return <Fenetre titre="Accord écrit d’un client" fermer={fermer}><form onSubmit={(e) => { e.preventDefault(); ok((x) => { x.accords.push({ clientId: c, produitId: p, date: aujourdhui(), fichier: fic, fin: fin || undefined, conditions: cond.trim() || undefined }); }); }}>
    <Champ nom="Client"><select value={c} onChange={(e) => setC(e.target.value)}>{s.clients.filter((x) => !x.archive).map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></Champ>
    <Champ nom="Produit"><select value={p} onChange={(e) => setP(e.target.value)}>{f.produits.map((x) => <option key={x} value={x}>{s.produits.find((y) => y.id === x)?.nom}</option>)}</select></Champ>
    <Champ nom="Contrôles renforcés prévus"><input value={cond} onChange={(e) => setCond(e.target.value)} /></Champ><Champ nom="Valable jusqu’au"><input type="date" value={fin} onChange={(e) => setFin(e.target.value)} /></Champ>
    <div className="champ"><span>Fichier</span><ChoisirFichier nom="Fichier" v={fic} set={setFic} /></div>
    <label className="case"><input type="checkbox" required checked={vu} onChange={(e) => setVu(e.target.checked)} />Le client accepte expressément ce fournisseur sans certificat. Une clause générale de vente ne suffit pas.</label><p><a href="#/documents/MOD-05">Modèle d’accord à envoyer au client</a></p><button className="btn principal" disabled={!fic}>Enregistrer</button>{!fic && <span className="aide"> Joindre le fichier d’abord.</span>}</form></Fenetre>;
}
function FRisques({ f, fermer }: { f: F; fermer: () => void }) {
  const s = useEtat(); const [l, setL] = useState(structuredClone(f.risques)); const p = (i: number, y: Partial<F['risques'][number]>) => setL(l.map((x, k) => k === i ? { ...x, ...y } : x));
  return <Fenetre titre={`Risques : ${f.nom}`} fermer={fermer} large><form onSubmit={(e) => { e.preventDefault(); modifier((x) => { const y = x.fournisseurs.find((z) => z.id === f.id)!; y.risques = l.filter((r) => r.nom.trim()); y.risquesVus = { date: aujourdhui(), par: x.moi }; y.journal.push({ date: aujourdhui(), qui: x.moi, texte: 'Risques réévalués.' }); }); fermer(); }}><p className="aide">Le niveau décide des pièces demandées et du rythme d’évaluation.</p><div className="lignes-form">{l.map((r, i) => <div key={i}><div className="l3"><Champ nom="Risque"><input required value={r.nom} onChange={(e) => p(i, { nom: e.target.value })} /></Champ></div><div className="l2"><Champ nom="Niveau"><select value={r.niveau} onChange={(e) => p(i, { niveau: e.target.value as 'Faible' })}><option>Faible</option><option>Moyen</option><option>Élevé</option></select></Champ></div><div className="l4"><Champ nom="Pourquoi"><input required value={r.motif} onChange={(e) => p(i, { motif: e.target.value })} /></Champ></div><div className="l3"><Champ nom="Ce que nous faisons"><input required={r.niveau !== 'Faible'} value={r.mesure ?? ''} onChange={(e) => p(i, { mesure: e.target.value })} /></Champ></div>{indices(f, s, r.nom).length > 0 && <small className="l12">Dans les dossiers : {indices(f, s, r.nom).join(' · ')}</small>}</div>)}</div><div className="actions suite"><button className="btn principal">Enregistrer : {s.moi}</button><button type="button" className="btn" onClick={() => setL([...l, { nom: '', niveau: 'Moyen', motif: '' }])}>Ajouter un risque</button></div></form></Fenetre>;
}
function FDecision({ f, fermer, ok }: { f: F; fermer: () => void; ok: (g: (x: F) => void, t: string) => void }) {
  const s = useEtat(); const [d, setD] = useState(f.decision.statut); const [m, setM] = useState('');
  const manque = piecesDe(f, s).filter((p) => !PIECE_VALABLE.includes(statutPiece(p)));
  return <Fenetre titre="Décision" fermer={fermer}><form onSubmit={(e) => { e.preventDefault(); ok((x) => { x.decision = { statut: d, date: aujourdhui(), par: s.moi, motif: m }; }, `Décision : ${{ approuve: 'approuvé', 'en-cours': 'en cours', bloque: 'bloqué' }[d]}. ${m}`); }}>
    <Champ nom="Décision"><select value={d} onChange={(e) => setD(e.target.value as typeof d)}><option value="approuve">Approuver</option><option value="en-cours">Remettre à l’étude</option><option value="bloque">Bloquer</option></select></Champ>
    {d === 'approuve' && manque.length > 0 && <p className="bandeau conditions">Pièce(s) à obtenir : {manque.map((p) => p.nom).join(', ')}. Dites pourquoi vous approuvez quand même.</p>}
    <Champ nom="Motif"><textarea required value={m} onChange={(e) => setM(e.target.value)} /></Champ><button className="btn principal">Signer : {s.moi}</button></form></Fenetre>;
}

/** Tout le dossier sur papier : décision, certificat, pièces, risques, accords, enregistrements et échanges. */
function dossier(s: Etat, f: F): string {
  const tab = (titre: string, tetes: string[], l: string[][]) => `<h3>${h(titre)}</h3>${l.length ? `<table><tr>${tetes.map((x) => `<th style="width:auto">${h(x)}</th>`).join('')}</tr>${l.map((y) => `<tr>${y.map((x) => `<td>${h(x)}</td>`).join('')}</tr>`).join('')}</table>` : '<p>Aucun.</p>'}`;
  const st = statutFournisseur(f); const nom = (l: { id: string; nom: string }[], id: string) => l.find((x) => x.id === id)?.nom ?? '';
  const NOMS = { approuve: 'Approuvé', conditions: 'Sous conditions', bloque: 'Bloqué', 'en-cours': 'En cours' } as Record<string, string>;
  const lots = s.lots.filter((l) => l.fournisseurId === f.id).map((l) => l.numero);
  const fiches = s.fiches.filter((x) => registre(x.registre)?.champs.some((y) => (y.type === 'fournisseur' && x.valeurs[y.id] === f.id) || (y.type === 'lot' && lots.includes(x.valeurs[y.id]))));
  return `<p><strong>${NOMS[st.statut] ?? st.statut}</strong>. Décision du ${lisible(f.decision.date)} par ${h(f.decision.par)} : ${h(f.decision.motif)}</p>`
    + tab('Certificats', ['Référentiel et numéro', 'Périmètre', 'Produits couverts', 'Vérifié', 'Échéance'], f.certificats.map((c) => [[c.referentiel, c.organisme, c.numero].filter(Boolean).join(', '), [c.site, c.perimetre].filter(Boolean).join(' : '), c.couvre.map((x) => nom(s.produits, x)).join(', '), c.verifie ? `${lisible(c.verifie.date)}, ${c.verifie.ou}` : 'Non', `${lisible(c.echeance)}${certificatValable(c) ? '' : ' (non valable)'}`]))
    + tab('Pièces', ['Pièce', 'État', 'Reçue le', 'Valable jusqu’au', 'Vérifiée par', 'Fichier'], piecesDe(f, s).map((p) => [p.nom, p.sansObjet ? `Sans objet : ${p.sansObjet}` : ETAT_PIECE[statutPiece(p)][1].slice(2), lisible(p.date), p.expire ? lisible(p.expire) : '', p.avis ? p.avis.par : '', p.fichier ? nomFichier(p.fichier) : '']))
    + tab('Risques', ['Risque', 'Niveau', 'Raison', 'Ce que nous faisons'], f.risques.map((x) => [x.nom, x.niveau, x.motif, x.mesure ?? '']))
    + tab('Évaluations', ['Date', 'Total', 'Décision'], evaluations(f, s).map((x) => [lisible(x.date), `${x.score} %`, x.decision]))
    + tab('Accords écrits des clients', ['Client', 'Produit', 'Signé le', 'Jusqu’au', 'Conditions', 'Fichier'], f.accords.map((a) => [nom(s.clients, a.clientId), nom(s.produits, a.produitId), lisible(a.date), lisible(a.fin), a.conditions ?? '', nomFichier(a.fichier)]))
    + tab('Enregistrements', ['Registre', 'Sujet', 'État'], fiches.map((x) => { const q = registre(x.registre)!; return [q.titre, titreDe(q, x, s), x.signee ? `Signé le ${lisible(x.signee.date)}` : 'À signer']; }))
    + tab('Échanges et décisions', ['Date', 'Qui', 'Quoi'], [...f.journal].reverse().map((j) => [lisible(j.date), j.qui, j.texte]));
}
