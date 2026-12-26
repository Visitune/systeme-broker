import { Audits } from './ecrans/Audit';
import { useEffect, useState } from 'react';
import { Building2, ClipboardCheck, Factory, FileText, FlaskConical, Folder, GraduationCap, House, Landmark, ListChecks, MessageSquarePlus, Package, Search, Settings, ShieldAlert, Siren, Truck, type LucideIcon } from 'lucide-react';
import { modifier, telecharger, useEcriture, useEtat } from './magasin';
import { Affaire, Affaires } from './ecrans/Affaires';
import { Fournisseur } from './ecrans/Fournisseur';
import { NouveauProbleme, Probleme, Qualite } from './ecrans/Qualite';
import { Retrait } from './ecrans/Retrait';
import { FicheLot } from './ecrans/Lot';
import { Certificats, CollectePieces, Fournisseurs } from './ecrans/SuiviFournisseurs';
import { Accueil, Avancement, Clients, Livraison, Produits } from './ecrans/Simples';
import { Documents, PageDocument } from './ecrans/Documents';
import { Actions, BilanReclamations, Crise, Engagement, Enregistrements, Equipe, Lots, Matrice, Revues } from './ecrans/Pilotage';
import { Reglages } from './ecrans/Reglages';
import { PageRegistre, titreDe } from './ecrans/Registre';
import { Couverture } from './consultant/EspaceConsultant';
import { nomFichier, registre, registres } from './metier/registres';
import { accueilDe, rubriqueDe, rubriques } from './rubriques';
import { Diagrammes } from './outils/Diagrammes';
import { Risques, Synthese } from './outils/Risques';
import { aller, Fenetre } from './ui';

const ICONES: Record<string, LucideIcon> = { clients: Building2, fournisseurs: Factory, produits: Package, affaires: Truck, controles: FlaskConical, qualite: ListChecks, direction: Landmark, equipe: GraduationCap, risques: ShieldAlert, audits: ClipboardCheck, crise: Siren, documents: FileText, enregistrements: Folder, reglages: Settings };
const lireRoute = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''));

function Ecran({ route }: { route: string }) {
  const [a, b, c, d] = route.split('/');
  switch (a) {
    case 'clients': return <Clients id={b} />;
    case 'fournisseurs': return b === 'pieces' ? <CollectePieces /> : b === 'certificats' ? <Certificats /> : b ? <Fournisseur key={b} id={b} /> : <Fournisseurs />;
    case 'produits': return <Produits id={b} />;
    case 'affaires': return b ? <Affaire id={b} /> : <Affaires />;
    case 'livraisons': return <Livraison id={b} />;
    case 'qualite': return b === 'nouveau' ? <NouveauProbleme /> : b === 'actions' ? <Actions /> : b === 'bilan' ? <BilanReclamations /> : b ? <Probleme id={b} /> : <Qualite />;
    case 'retrait': return <Retrait lot={b} />;
    case 'systeme': return b === 'diagrammes' ? <Diagrammes /> : b === 'synthese' ? <Synthese /> : <Risques />;
    case 'documents': return b ? <PageDocument key={b} id={b} /> : <Documents />;
    case 'enregistrements': return <Enregistrements />;
    case 'lots': return b ? <FicheLot id={b} /> : <Lots />;
    case 'avancement': return <Avancement />;
    case 'direction': return b === 'revue' ? <Revues id={c} /> : <Engagement />;
    case 'equipe': return b === 'formations' ? <Matrice /> : <Equipe />;
    case 'audits': return <Audits id={b} />;
    case 'crise': return <Crise exercices={b === 'exercices'} />;
    case 'r': return <PageRegistre key={`${b}/${c}/${d}`} id={b} fiche={c} depart={d} />;
    case 'reglages': return <Reglages b={b} c={c} />;
    case 'consultant': return <Couverture />;
    default: return <Accueil />;
  }
}
function Recherche() {
  const s = useEtat(); const [q, setQ] = useState(''); const m = q.trim().toLowerCase();
  const tout: [string, string, string][] = [...s.clients.map((x): [string, string, string] => [x.nom, 'Client', `clients/${x.id}`]), ...s.fournisseurs.flatMap((x): [string, string, string][] => [[x.nom, 'Fournisseur', `fournisseurs/${x.id}`], ...x.certificats.map((c): [string, string, string] => [`${c.referentiel} ${c.numero ?? ''} ${nomFichier(c.fichier)}`, `Certificat de ${x.nom}`, `fournisseurs/${x.id}`]), ...x.pieces.filter((p) => p.date).map((p): [string, string, string] => [p.nom, `Pièce de ${x.nom}`, `fournisseurs/${x.id}`])]), ...s.produits.map((x): [string, string, string] => [x.nom, 'Produit', `produits/${x.id}`]), ...s.lots.map((x): [string, string, string] => [x.numero, 'Lot', `lots/${x.numero}`]), ...s.livraisons.map((x): [string, string, string] => [x.id, `Livraison, lot ${x.lot}`, `livraisons/${x.id}`]), ...s.documents.map((x): [string, string, string] => [x.titre, x.code, `documents/${x.id}`]), ...registres().map((x): [string, string, string] => [x.titre, 'Registre', `r/${x.id}`]), ...s.fiches.flatMap((x): [string, string, string][] => { const r = registre(x.registre); return r ? [[titreDe(r, x, s), r.titre, `r/${r.id}/${x.id}`]] : []; }), ...s.affaires.map((x): [string, string, string] => [x.titre, 'Affaire', `affaires/${x.id}`]), ...s.problemes.map((x): [string, string, string] => [x.titre, x.id, `qualite/${x.id}`])];
  const r = m.length > 1 ? tout.filter(([a, b]) => `${a} ${b}`.toLowerCase().includes(m)).slice(0, 8) : [];
  return <form className="recherche" role="search" onSubmit={(e) => { e.preventDefault(); if (r[0]) { aller(r[0][2]); setQ(''); } }}><Search size={16} /><input aria-label="Rechercher partout" placeholder="Nom, lot, certificat, document…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setQ(''); }} />
    {m.length > 1 && <ul>{r.map(([a, b, l], i) => <li key={i}><a href={`#/${l}`} onClick={() => setQ('')}>{a}<small>{b}</small></a></li>)}{!r.length && <li className="vide">Rien trouvé.</li>}</ul>}</form>;
}
function Remarques({ route, fermer }: { route: string; fermer: () => void }) {
  const s = useEtat(); const [t, setT] = useState(''); const texte = s.remarques.map((r) => `[${r.page}] ${r.texte}`).join('\n');
  return <Fenetre titre="Votre avis sur cet écran" fermer={fermer}><form onSubmit={(e) => { e.preventDefault(); modifier((x) => { x.remarques.push({ date: new Date().toISOString(), page: route || 'accueil', texte: t.trim() }); }); setT(''); }}><textarea required aria-label="Remarque" placeholder="Ce qui manque, gêne ou plaît…" value={t} onChange={(e) => setT(e.target.value)} /><button className="btn principal">Ajouter</button></form>
    {texte && <><h3>Déjà notées</h3><textarea className="message petit" readOnly value={texte} /><div className="actions"><button className="btn" onClick={() => telecharger(new Blob([texte], { type: 'text/plain' }), 'remarques.txt')}>Télécharger pour les transmettre</button></div></>}</Fenetre>;
}
export function App() {
  const s = useEtat(); const [route, setRoute] = useState(lireRoute); const [avis, setAvis] = useState(false);
  useEffect(() => { const f = () => { setRoute(lireRoute()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const active = rubriqueDe(route); const ec = useEcriture(); const ouverts = s.retraits.filter((r) => !r.fin), enCours = ouverts.find((r) => !r.exercice) ?? ouverts[0];
  return <div className="cadre"><aside className="menu"><div className="marque">{s.societe}</div><nav aria-label="Menu principal"><a href="#/" aria-current={route === '' ? 'page' : undefined}><House size={17} />Accueil</a>{(['Au quotidien', 'Pilotage', 'Références'] as const).map((g) => <div key={g}><h2>{g}</h2>{rubriques().filter((r) => r.groupe === g).map((r) => { const I = ICONES[r.id]; return <a key={r.id} href={`#/${accueilDe(r)}`} aria-current={active === r ? 'page' : undefined}><I size={17} />{r.titre}</a>; })}</div>)}</nav>
    <div className="bas"><p>Version d’essai. Données gardées sur ce poste.</p><button onClick={() => setAvis(true)}><MessageSquarePlus size={16} /> Donner un avis</button><a href="#/consultant">Contrôle du consultant</a></div></aside>
    <div className="corps"><div className="haut"><Recherche /><div className="moi"><span className={`ecriture ${ec}`} role="status">{{ enregistre: 'Enregistré', 'en-cours': 'Enregistrement…', erreur: 'Pas enregistré', memoire: 'Rien n’est gardé' }[ec]}</span><select aria-label="Je suis" value={s.moi} onChange={(e) => { const v = e.target.value; modifier((x) => { x.moi = v; }); }}>{s.equipe.map((p) => <option key={p.id}>{p.nom}</option>)}</select></div><a className={`btn retrait ${enCours ? 'actif' : ''}`} href={enCours && !enCours.exercice ? `#/retrait/${enCours.id}` : '#/retrait'}>{enCours ? (enCours.exercice ? 'Exercice en cours' : 'Retrait en cours') : 'Retrait / rappel'}</a></div><main key={route}><Ecran route={route} /></main></div>
    {avis && <Remarques route={route} fermer={() => setAvis(false)} />}</div>;
}
