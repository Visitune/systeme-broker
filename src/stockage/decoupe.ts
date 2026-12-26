import type { Etat } from '../metier/types';
import type { Objet, TraceBase } from './base';

export const LISTES = { equipe: 'id', anciens: 'id', clients: 'id', fournisseurs: 'id', produits: 'id', affaires: 'id', lots: 'numero', livraisons: 'id', problemes: 'id', retraits: 'id', diagrammes: 'id', etudes: 'diagrammeId', documents: 'id', fiches: 'id', audits: 'id', revues: 'id', formulaires: 'id', themes: 'id' } as const;
export const REGLAGES = ['societe', 'moi', 'profil', 'besoins', 'remarques', 'etapesRetrait', 'bibliotheque', 'reglesPieces', 'referentiels', 'piecesLivraison', 'textes', 'identite', 'nonApplicables', 'sauvegarde'] as const;

export function decouper(e: Etat): Map<string, unknown> {
  const m = new Map<string, unknown>();
  for (const [l, id] of Object.entries(LISTES)) for (const x of e[l as keyof typeof LISTES] as unknown as Record<string, string>[]) m.set(`${l}/${x[id]}`, x);
  for (const r of REGLAGES) if (e[r] !== undefined) m.set(`reglages/${r}`, e[r]);
  return m;
}
export function recomposer(objets: Objet[]): Etat {
  const e: Record<string, unknown> = {};
  for (const l of Object.keys(LISTES)) e[l] = [];
  for (const o of [...objets].sort((a, b) => a.n - b.n)) {
    if (o.supprime) continue;
    const [l, ...reste] = o.cle.split('/');
    if (l === 'reglages') e[reste.join('/')] = o.v; else (e[l] as unknown[] | undefined)?.push(o.v);
  }
  (e.problemes as { id: string }[]).sort((a, b) => b.id.localeCompare(a.id, 'fr', { numeric: true }));
  return e as unknown as Etat;
}
export const estEtat = (e: unknown): e is Etat => !!e && typeof e === 'object' && typeof (e as Etat).societe === 'string' && Object.keys(LISTES).every((l) => Array.isArray((e as Record<string, unknown>)[l])) && REGLAGES.every((r) => r === 'sauvegarde' || (e as Record<string, unknown>)[r] !== undefined);

/** Ce qui a changé depuis la dernière écriture, et rien d'autre. */
export function changements(connus: Map<string, { json: string; rev: number; n: number }>, e: Etat, par: string, date = new Date().toISOString()) {
  const objets: Objet[] = [], traces: TraceBase[] = []; const neuf = decouper(e); let i = 0;
  for (const [cle, v] of neuf) {
    const json = JSON.stringify(v), a = connus.get(cle); if (a?.json === json) continue;
    objets.push({ cle, rev: (a?.rev ?? 0) + 1, n: a?.n ?? Date.parse(date) * 1000 + i++, maj: date, par, v });
    if (cle !== 'reglages/moi') traces.push({ cle, date, par, action: a ? 'modification' : 'création', avant: a ? JSON.parse(a.json) : undefined });
  }
  for (const [cle, a] of connus) if (!neuf.has(cle)) { objets.push({ cle, rev: a.rev + 1, n: a.n, maj: date, par, v: JSON.parse(a.json), supprime: true }); traces.push({ cle, date, par, action: 'suppression', avant: JSON.parse(a.json) }); }
  return { objets, traces };
}
