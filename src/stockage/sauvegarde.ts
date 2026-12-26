import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { Etat } from '../metier/types';
import type { FichierBase, TraceBase } from './base';
import { completer } from '../metier/migration';
import { estEtat } from './decoupe';

export async function creerZip(e: Etat, journal: TraceBase[], fichiers: FichierBase[]): Promise<Uint8Array> {
  const z: Record<string, Uint8Array> = {
    'donnees.json': strToU8(JSON.stringify({ format: 1, date: new Date().toISOString(), etat: e })), 'journal.json': strToU8(JSON.stringify(journal)),
    'fichiers.json': strToU8(JSON.stringify(fichiers.map(({ contenu: _, ...f }) => f))),
  };
  for (const f of fichiers) z[`fichiers/${f.id}/${f.nom.replace(/[\\/:*?"<>|]/g, '_')}`] = new Uint8Array(await f.contenu.arrayBuffer());
  return zipSync(z, { level: 6 });
}
/** Lit et vérifie tout avant de rendre quoi que ce soit. */
export function lireZip(octets: Uint8Array): { etat: Etat; journal: TraceBase[]; fichiers: FichierBase[]; date: string } {
  let z: Record<string, Uint8Array>; try { z = unzipSync(octets); } catch { throw new Error('Ce fichier n’est pas une sauvegarde lisible.'); }
  if (!z['donnees.json'] || !z['journal.json'] || !z['fichiers.json']) throw new Error('Ce fichier ZIP n’est pas une sauvegarde de ce système.');
  const d = JSON.parse(strFromU8(z['donnees.json'])) as { format: number; date: string; etat: unknown };
  const etat = completer(d.etat); if (d.format !== 1 || !estEtat(etat)) throw new Error('Cette sauvegarde est incomplète ou d’une autre version.');
  const metas = JSON.parse(strFromU8(z['fichiers.json'])) as Omit<FichierBase, 'contenu'>[];
  const fichiers = metas.map((m) => { const c = Object.keys(z).find((k) => k.startsWith(`fichiers/${m.id}/`)); if (!c || z[c].length !== m.taille) throw new Error(`Fichier joint manquant ou abîmé : ${m.nom}`); return { ...m, contenu: new Blob([z[c] as Uint8Array<ArrayBuffer>], { type: m.type }) }; });
  return { etat, journal: JSON.parse(strFromU8(z['journal.json'])) as TraceBase[], fichiers, date: d.date };
}
