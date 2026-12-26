// Base locale du navigateur (IndexedDB). Un objet par fiche : modifier une fiche ne réécrit jamais les autres.
// Chaque objet porte un numéro de révision et une date, pour la synchronisation avec un dossier OneDrive.
export interface Objet { cle: string; rev: number; n: number; maj: string; par: string; v: unknown; supprime?: boolean }
export interface TraceBase { n?: number; cle: string; date: string; par: string; action: 'création' | 'modification' | 'suppression'; avant?: unknown }
export interface FichierBase { id: string; nom: string; type: string; taille: number; date: string; par: string; contenu: Blob }

const attendre = <T>(r: IDBRequest<T>) => new Promise<T>((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const finir = (t: IDBTransaction) => new Promise<void>((ok, ko) => { t.oncomplete = () => ok(); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error ?? new Error('Écriture annulée')); });

/** Tout ou rien : une erreur en cours de route annule aussi ce qui précède (sinon le navigateur validerait le début). */
async function toutOuRien(stores: string[], faire: (t: IDBTransaction) => void) {
  const t = (await ouvrir()).transaction(stores, 'readwrite'); const f = finir(t);
  try { faire(t); } catch (e) { f.catch(() => {}); t.abort(); throw e; }
  await f;
}

let base: Promise<IDBDatabase> | null = null;
export function ouvrir(): Promise<IDBDatabase> {
  return base ??= new Promise((ok, ko) => {
    const r = indexedDB.open('systeme-broker', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('objets', { keyPath: 'cle' }); r.result.createObjectStore('journal', { keyPath: 'n', autoIncrement: true }); r.result.createObjectStore('fichiers', { keyPath: 'id' }); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); base = null; }; ok(r.result); };
    r.onerror = () => { base = null; ko(r.error); };
  });
}
export async function lireObjets(): Promise<Objet[]> { const d = await ouvrir(); return attendre(d.transaction('objets').objectStore('objets').getAll()); }
/** Fiches et journal partent dans la même transaction : tout est écrit, ou rien. */
export async function ecrire(objets: Objet[], traces: TraceBase[]) {
  await toutOuRien(['objets', 'journal'], (t) => { for (const o of objets) t.objectStore('objets').put(o); for (const x of traces) t.objectStore('journal').add(x); });
}
export async function lireJournal(max = 300): Promise<TraceBase[]> {
  const d = await ouvrir(); const r: TraceBase[] = [];
  return new Promise((ok, ko) => { const c = d.transaction('journal').objectStore('journal').openCursor(null, 'prev'); c.onerror = () => ko(c.error); c.onsuccess = () => { const x = c.result; if (!x || r.length >= max) ok(r); else { r.push(x.value as TraceBase); x.continue(); } }; });
}
export async function mettreFichier(f: FichierBase) { const t = (await ouvrir()).transaction('fichiers', 'readwrite'); const fin = finir(t); t.objectStore('fichiers').put(f); await fin; }
export async function lireFichier(id: string): Promise<FichierBase | undefined> { const d = await ouvrir(); return attendre(d.transaction('fichiers').objectStore('fichiers').get(id)); }
export async function lireFichiers(): Promise<FichierBase[]> { const d = await ouvrir(); return attendre(d.transaction('fichiers').objectStore('fichiers').getAll()); }
/** Remplace tout le contenu en une seule transaction. En cas d'erreur, l'ancien contenu reste. */
export async function remplacerTout(objets: Objet[], journal: TraceBase[], fichiers: FichierBase[]) {
  await toutOuRien(['objets', 'journal', 'fichiers'], (t) => {
    for (const s of ['objets', 'journal', 'fichiers']) t.objectStore(s).clear();
    for (const o of objets) t.objectStore('objets').put(o);
    for (const x of journal) t.objectStore('journal').put(x);
    for (const x of fichiers) t.objectStore('fichiers').put(x);
  });
}
