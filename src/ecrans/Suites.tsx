import { modifier, useEtat } from '../magasin';
import { blocageDe, preparerBlocage, preparerInfos, suitesLot } from '../metier/enchainements';
import type { Jour } from '../metier/types';
import { Bloc, Pastille } from '../ui';

/** Après un résultat mauvais ou un risque : bloquer le lot, prévenir chaque client livré. Les fiches sont préparées, une personne les signe. */
export function Suites({ lot, motif, origine, depuis }: { lot: string; motif: string; origine: string; depuis: Jour }) {
  const s = useEtat(); const b = blocageDe(s, lot), l = suitesLot(s, lot, depuis), n = l.filter((x) => x.etat === 'a-faire').length; const M = { 'a-faire': ['danger', 'À faire'], prepare: ['attention', 'Préparée, à envoyer et à signer'], fait: ['ok', 'Client informé'] } as const;
  return <Bloc titre={`Suites pour le lot ${lot}`} droite={<div className="actions">{!b.bloque && <button className="btn danger" onClick={() => modifier((e) => { preparerBlocage(e, lot, motif); })}>Bloquer le lot</button>}{n > 0 && <button className="btn principal" onClick={() => modifier((e) => { preparerInfos(e, lot, motif, origine, depuis); })}>{`Préparer l’information de ${n} client(s)`}</button>}<a className="btn" href={`#/retrait/${lot}`}>Retirer ce lot</a></div>}>
    <table><tbody><tr><td>Lot</td><td>{b.fiche ? <a href={`#/r/blocages/${b.fiche}`}>{b.bloque ? 'Lot bloqué' : 'Lot libéré'}</a> : 'Pas bloqué'}</td><td><Pastille ton={b.bloque ? 'danger' : 'neutre'}>{b.bloque ? 'Bloqué' : 'Livrable'}</Pastille></td></tr>
      {l.map((x) => <tr key={x.clientId}><td>{x.nom}</td><td>{x.fiche ? <a href={`#/r/infos-client/${x.fiche}`}>Voir la fiche</a> : ''}</td><td><Pastille ton={M[x.etat][0]}>{M[x.etat][1]}</Pastille></td></tr>)}</tbody></table>{!l.length && <p className="vide">Ce lot n’a été livré à aucun client.</p>}</Bloc>;
}
