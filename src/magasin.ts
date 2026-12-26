import { useSyncExternalStore } from 'react';
import { donneesDemo } from './demo/donnees';
import { completer, migrer } from './metier/migration';
import { configurer } from './metier/registres';
import type { Etat } from './metier/types';
import * as B from './stockage/base';
import { changements, decouper, estEtat, recomposer } from './stockage/decoupe';
import { creerZip, lireZip } from './stockage/sauvegarde';

export type EtatEcriture = 'enregistre' | 'en-cours' | 'erreur' | 'memoire';
let etat: Etat; let ecriture: EtatEcriture = 'enregistre';
const connus = new Map<string, { json: string; rev: number; n: number }>();
const abonnes = new Set<() => void>(); let minuteur: ReturnType<typeof setTimeout> | undefined; let file: Promise<void> = Promise.resolve();
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('systeme-broker');
const prevenir = () => abonnes.forEach((f) => f());
const poser = (e: Etat) => { configurer(e.formulaires); etat = e; };
const retenir = (o: B.Objet[]) => { for (const x of o) if (x.supprime) connus.delete(x.cle); else connus.set(x.cle, { json: JSON.stringify(x.v), rev: x.rev, n: x.n }); };

async function relire(): Promise<boolean> { const o = await B.lireObjets(); if (!o.length) return false; const e = completer(recomposer(o)); if (!estEtat(e)) throw new Error('Données locales illisibles'); connus.clear(); retenir(o); poser(migrer(e)); return true; }
export async function demarrer() {
  try { if (!await relire()) poser(donneesDemo()); await enregistrer(); }
  catch (x) {
    // Ne jamais écraser des données qu'on n'a pas su lire : on travaille en mémoire et on le dit.
    console.warn('Base locale indisponible', x); poser(donneesDemo()); ecriture = 'memoire';
  }
  canal?.addEventListener('message', () => { void enregistrer().then(relire).then(prevenir); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) void enregistrer(); });
  addEventListener('beforeunload', (e) => { if (ecriture === 'en-cours' || ecriture === 'erreur') { void enregistrer(); e.preventDefault(); } });
}
/** Les écritures se suivent, jamais en même temps. */
export function enregistrer(): Promise<void> {
  clearTimeout(minuteur);
  return file = file.then(async () => {
    if (ecriture === 'memoire') return;
    const { objets, traces } = changements(connus, etat, etat.moi);
    try { if (objets.length) { await B.ecrire(objets, traces); retenir(objets); canal?.postMessage(1); } if (ecriture !== 'enregistre') { ecriture = changements(connus, etat, etat.moi).objets.length ? 'en-cours' : 'enregistre'; prevenir(); } }
    catch (x) { console.warn('Écriture impossible', x); ecriture = 'erreur'; prevenir(); }
  });
}
export function modifier(f: (e: Etat) => void) {
  const c = structuredClone(etat); f(c); poser(c); if (ecriture !== 'memoire') { ecriture = 'en-cours'; clearTimeout(minuteur); minuteur = setTimeout(() => void enregistrer(), 400); } prevenir();
}
export const lireEtat = () => etat;
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
export const useEtat = (): Etat => useSyncExternalStore(abonner, lireEtat);
export const useEcriture = (): EtatEcriture => useSyncExternalStore(abonner, () => ecriture);
export const uid = () => crypto.getRandomValues(new Uint32Array(2)).reduce((t, x) => t + x.toString(36), '');

/** Remplace tout le système : exemple, système neuf ou sauvegarde. */
export async function remplacer(e: Etat, journal: B.TraceBase[] = [], fichiers: B.FichierBase[] = []) {
  await enregistrer(); const n = Date.now() * 1000; const date = new Date().toISOString();
  const objets = [...decouper(e)].map(([cle, v], i): B.Objet => ({ cle, v, rev: 1, n: n + i, maj: date, par: e.moi }));
  await B.remplacerTout(objets, journal, fichiers); connus.clear(); retenir(objets); poser(e); ecriture = 'enregistre'; canal?.postMessage(1); prevenir();
}
export const reinitialiser = () => remplacer({ ...donneesDemo(), remarques: etat.remarques });
export async function sauvegarder(): Promise<Blob> {
  modifier((e) => { e.sauvegarde = new Date().toISOString(); }); await enregistrer();
  return new Blob([await creerZip(etat, await B.lireJournal(Infinity), await B.lireFichiers()) as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}
export async function restaurer(f: File) { const r = lireZip(new Uint8Array(await f.arrayBuffer())); await remplacer(migrer(r.etat), r.journal, r.fichiers); }

// Fichiers joints : la fiche garde « fic:identifiant:nom ».
export const MAX_FICHIER = 25 * 1024 * 1024;
export async function joindre(f: File): Promise<string> {
  if (f.size > MAX_FICHIER) throw new Error('Fichier trop lourd : 25 Mo au plus.');
  const id = uid(); await B.mettreFichier({ id, nom: f.name, type: f.type, taille: f.size, date: new Date().toISOString(), par: etat.moi, contenu: f }); return `fic:${id}:${f.name}`;
}
export async function ouvrirFichier(v: string) {
  const f = await B.lireFichier(v.split(':')[1]); if (!f) throw new Error('Fichier introuvable sur ce poste.');
  const u = URL.createObjectURL(f.contenu);
  // Seuls les formats sans programme s'ouvrent ici ; les autres se téléchargent.
  if (/^(application\/pdf|image\/(png|jpeg|gif|webp)|text\/plain)$/.test(f.type)) open(u, '_blank', 'noopener'); else telecharger(f.contenu, f.nom);
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export function telecharger(b: Blob, nom: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
