import { useCallback, useEffect, useRef, useState } from 'react';
import { addEdge, Background, ConnectionMode, Controls, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, useEdgesState, useNodesState, useReactFlow, type Connection, type Edge, type Node, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AlignCenter, Printer, Trash2, Undo2 } from 'lucide-react';
import { ACTEURS, MODELES } from '../demo/donnees';
import { modifier, uid, useEtat } from '../magasin';
import { aligner, etudeARevoir } from '../metier/regles';
import type { Diagramme, TypeNoeud } from '../metier/types';
import { Bloc, Champ, Fenetre, OngletsDe, Page } from '../ui';
import { imprimer } from './impression';

type Donnees = { type: TypeNoeud; label: string; acteur: string; responsable: string; dangers: number };
type N = Node<Donnees, 'forme'>;
const FORMES: [TypeNoeud, string][] = [['etape', 'Étape'], ['decision', 'Question'], ['transport', 'Transport'], ['stockage', 'Stockage'], ['debut', 'Début ou fin']];

function Forme({ data, selected }: NodeProps<N>) {
  return <div className={`forme ${data.type} a-${ACTEURS.includes(data.acteur) ? ACTEURS.indexOf(data.acteur) : 4} ${selected ? 'choisi' : ''}`}>
    {([['t', Position.Top], ['r', Position.Right], ['b', Position.Bottom], ['l', Position.Left]] as const).map(([i, p]) => <Handle key={i} id={i} type="source" position={p} />)}
    <span>{data.label}</span><small>{data.acteur}</small>{data.dangers > 0 && <b title="Dangers étudiés">{data.dangers}</b>}</div>;
}
const types = { forme: Forme };
const fleche = { type: 'smoothstep', style: { stroke: '#52605b', strokeWidth: 1.5 }, markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: '#52605b' } };
const versNoeuds = (d: Diagramme, compte: Record<string, number>): N[] => d.noeuds.map((n) => ({ id: n.id, type: 'forme', position: { x: n.x, y: n.y }, origin: [0.5, 0], data: { type: n.type, label: n.label, acteur: n.acteur, responsable: n.responsable, dangers: compte[n.id] ?? 0 } }));
const versLiens = (d: Diagramme): Edge[] => d.liens.map((l) => ({ id: l.id, source: l.source, target: l.target, sourceHandle: l.sortie, targetHandle: l.entree, label: l.label, ...fleche }));
const contenu = (ns: N[], es: Edge[]): Pick<Diagramme, 'noeuds' | 'liens'> => ({
  noeuds: ns.map((n) => ({ id: n.id, type: n.data.type, label: n.data.label, acteur: n.data.acteur, responsable: n.data.responsable, x: Math.round(n.position.x), y: Math.round(n.position.y) })),
  liens: es.map((e) => ({ id: e.id, source: e.source, target: e.target, sortie: e.sourceHandle ?? 'b', entree: e.targetHandle ?? 't', label: String(e.label ?? '') })),
});

export function Diagrammes() {
  const s = useEtat(); const [id, setId] = useState(s.diagrammes[0].id); const [nouveau, setNouveau] = useState(false);
  const d = s.diagrammes.find((x) => x.id === id) ?? s.diagrammes[0]; const e = s.etudes.find((x) => x.diagrammeId === d.id);
  return <Page titre="Diagrammes"><OngletsDe actif="systeme/diagrammes" />
    <Bloc><div className="barre"><select aria-label="Diagramme" value={d.id} onChange={(x) => setId(x.target.value)}>{s.diagrammes.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select><button className="btn" onClick={() => setNouveau(true)}>Nouveau diagramme</button><button className="btn" onClick={() => { const nom = prompt('Nom du diagramme', d.nom)?.trim(); if (nom) modifier((x) => { x.diagrammes.find((y) => y.id === d.id)!.nom = nom; }); }}>Renommer</button>{s.diagrammes.length > 1 && <button className="btn" onClick={() => { if (confirm(`Supprimer « ${d.nom} » et son étude de risques ? Le journal garde une trace.`)) { setId(s.diagrammes.find((y) => y.id !== d.id)!.id); modifier((x) => { x.diagrammes = x.diagrammes.filter((y) => y.id !== d.id); x.etudes = x.etudes.filter((y) => y.diagrammeId !== d.id); }); } }}>Supprimer le diagramme</button>}</div>
      {e && etudeARevoir(d, e) && <p className="bandeau conditions"><strong>Les étapes ont changé.</strong> <a href="#/systeme/risques">Revoir l’étude de risques</a></p>}
      <ReactFlowProvider key={d.id}><Editeur d={d} /></ReactFlowProvider></Bloc>
    {nouveau && <Fenetre titre="Partir d’un modèle" fermer={() => setNouveau(false)}><div className="modeles">{MODELES.map((m) => <button key={m.nom} onClick={() => { const i = uid(); modifier((x) => { x.diagrammes.push({ id: i, nom: m.nom, version: 1, noeuds: structuredClone(m.noeuds), liens: structuredClone(m.liens) }); x.etudes.push({ diagrammeId: i, dangers: [] }); }); setId(i); setNouveau(false); }}><strong>{m.nom}</strong><span>{m.aide}</span></button>)}</div></Fenetre>}
  </Page>;
}

function Editeur({ d }: { d: Diagramme }) {
  const s = useEtat(); const flux = useReactFlow(); const zone = useRef<HTMLDivElement>(null);
  const dangers = s.etudes.find((e) => e.diagrammeId === d.id)?.dangers ?? []; const compte: Record<string, number> = {}; dangers.forEach((x) => { compte[x.etapeId] = (compte[x.etapeId] ?? 0) + 1; });
  const [ns, setNs, onNs] = useNodesState<N>(versNoeuds(d, compte)); const [es, setEs, onEs] = useEdgesState<Edge>(versLiens(d));
  const passe = useRef<string[]>([]); const dernier = useRef(JSON.stringify(contenu(ns, es))); const [peutAnnuler, setPeutAnnuler] = useState(false);
  const actuel = useRef({ ns, es }); actuel.current = { ns, es };
  const sauver = useCallback(() => {
    const c = contenu(actuel.current.ns, actuel.current.es); const t = JSON.stringify(c); if (t === dernier.current) return;
    passe.current.push(dernier.current); dernier.current = t; setPeutAnnuler(true);
    modifier((x) => { const y = x.diagrammes.find((z) => z.id === d.id); if (y) Object.assign(y, c); });
  }, [d.id]);
  // Enregistre après une courte pause, et toujours en quittant l'écran.
  useEffect(() => { const t = setTimeout(sauver, 300); return () => clearTimeout(t); }, [ns, es, sauver]);
  useEffect(() => sauver, [sauver]);
  const poser = (c: Pick<Diagramme, 'noeuds' | 'liens'>) => { const x = { ...d, ...c }; setNs((avant) => versNoeuds(x, compte).map((n) => { const m = avant.find((a) => a.id === n.id)?.measured; return m ? { ...n, measured: m } : n; })); setEs(versLiens(x)); };
  const annuler = () => { sauver(); const t = passe.current.pop(); if (!t) return; dernier.current = t; const c = JSON.parse(t); poser(c); modifier((x) => { Object.assign(x.diagrammes.find((z) => z.id === d.id)!, c); }); setPeutAnnuler(passe.current.length > 0); };
  // Ouvre à une taille lisible, en haut du diagramme ; le bouton « ajuster » montre l'ensemble.
  const cadrer = () => { const l = flux.getNodesBounds(flux.getNodes()); const w = zone.current?.clientWidth ?? 800; const z = Math.min(1, Math.max(0.85, (w - 60) / l.width)); void flux.setViewport({ x: w / 2 - (l.x + l.width / 2) * z, y: 24 - l.y * z, zoom: z }); };
  const ajouter = (type: TypeNoeud, position: { x: number; y: number }) => { const id = uid(); setNs((l) => [...l.map((n) => ({ ...n, selected: false })), { id, type: 'forme', position, origin: [0.5, 0], selected: true, data: { type, label: FORMES.find((f) => f[0] === type)![1], acteur: 'Broker', responsable: 'Qualité', dangers: 0 } }]); setEs((l) => l.map((e) => ({ ...e, selected: false }))); };
  const n = ns.find((x) => x.selected); const e = es.find((x) => x.selected); const maj = (p: Partial<Donnees>) => setNs((l) => l.map((x) => x.id === n?.id ? { ...x, data: { ...x.data, ...p } } : x));
  return <><div className="barre outils">
    {FORMES.map(([t, nom]) => <button key={t} className={`btn mini-${t}`} draggable onDragStart={(x) => x.dataTransfer.setData('forme', t)} onClick={() => { const r = zone.current!.getBoundingClientRect(); ajouter(t, flux.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 })); }}>+ {nom}</button>)}
    <span className="espace" /><button className="btn" disabled={!peutAnnuler} onClick={annuler}><Undo2 size={15} /> Annuler</button><button className="btn" onClick={() => { poser(aligner({ ...d, ...contenu(ns, es) })); setTimeout(cadrer, 60); }}><AlignCenter size={15} /> Aligner</button><button className="btn" onClick={() => imprimer({ ...d, ...contenu(ns, es) }, s.societe)}><Printer size={15} /> Imprimer ou PDF</button></div>
    <div className="atelier"><div className="toile" ref={zone} onDragOver={(x) => x.preventDefault()} onDrop={(x) => { x.preventDefault(); const t = x.dataTransfer.getData('forme') as TypeNoeud; if (t) ajouter(t, flux.screenToFlowPosition({ x: x.clientX, y: x.clientY })); }}>
      <ReactFlow nodes={ns} edges={es} nodeTypes={types} onNodesChange={onNs} onEdgesChange={onEs} onConnect={(c: Connection) => setEs((l) => addEdge({ ...c, id: uid(), ...fleche }, l))} connectionMode={ConnectionMode.Loose} defaultEdgeOptions={fleche} onInit={() => setTimeout(cadrer, 30)} deleteKeyCode={['Delete', 'Backspace']} fitViewOptions={{ padding: 0.1 }} minZoom={0.2}><Background gap={20} /><Controls showInteractive={false} /></ReactFlow></div>
      <aside className="panneau">{n ? <><h3>Cette étape</h3><Champ nom="Texte"><textarea value={n.data.label} onChange={(x) => maj({ label: x.target.value })} /></Champ><Champ nom="Forme"><select value={n.data.type} onChange={(x) => maj({ type: x.target.value as TypeNoeud })}>{FORMES.map(([t, nom]) => <option key={t} value={t}>{nom}</option>)}</select></Champ><Champ nom="Qui la réalise"><input list="acteurs" value={n.data.acteur} onChange={(x) => maj({ acteur: x.target.value })} /><datalist id="acteurs">{ACTEURS.map((a) => <option key={a} value={a} />)}</datalist></Champ><Champ nom="Responsable"><input value={n.data.responsable} onChange={(x) => maj({ responsable: x.target.value })} /></Champ><p className="aide">{n.data.dangers} danger(s) étudié(s) à cette étape.</p></>
        : e ? <><h3>Cette flèche</h3><Champ nom="Texte, par exemple oui ou non"><input value={String(e.label ?? '')} onChange={(x) => setEs((l) => l.map((y) => y.id === e.id ? { ...y, label: x.target.value } : y))} /></Champ></> : <><h3>Mode d’emploi</h3><p>Cliquez une forme pour la modifier.</p><p>Tirez depuis un point du bord vers une autre forme pour créer une flèche.</p><p>Faites glisser un bouton du haut pour ajouter une étape où vous voulez.</p></>}
        {(n || e) && <button className="btn" onClick={() => { if (n) { setNs((l) => l.filter((x) => x.id !== n.id)); setEs((l) => l.filter((x) => x.source !== n.id && x.target !== n.id)); } else if (e) setEs((l) => l.filter((x) => x.id !== e.id)); }}><Trash2 size={15} /> Supprimer</button>}</aside></div>
    <ul className="legende">{ACTEURS.map((a, i) => <li key={a}><i className={`a-${i}`} />{a}</li>)}</ul></>;
}
