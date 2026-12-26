import { migrer as migrerAudits } from './audit';
import { BIBLIOTHEQUE } from './bibliotheque';
import { PIECES_LIVRAISON, REFERENTIELS, REGLES_PIECES } from './listes';
import type { Certificat, Etat } from './types';

/** Ajoute aux données d'une version précédente ce qui n'existait pas encore. Ne retire et n'invente rien. */
export function completer(brut: unknown): unknown {
  if (!brut || typeof brut !== 'object') return brut; const e = brut as Partial<Etat> & Record<string, unknown>;
  if (e.reglesPieces === undefined && Array.isArray(e.bibliotheque)) { const deja = new Set(e.bibliotheque.map((b) => b.texte)); e.bibliotheque = [...e.bibliotheque, ...structuredClone(BIBLIOTHEQUE).filter((b) => !deja.has(b.texte))]; }
  e.reglesPieces ??= structuredClone(REGLES_PIECES); e.referentiels ??= structuredClone(REFERENTIELS); e.piecesLivraison ??= structuredClone(PIECES_LIVRAISON); e.textes ??= 1;
  if (Array.isArray(e.fournisseurs)) for (const f of e.fournisseurs as (Etat['fournisseurs'][number] & { certificat?: Omit<Certificat, 'id'> })[]) {
    if (!Array.isArray(f.certificats)) f.certificats = f.certificat ? [{ id: `${f.id}-1`, ...f.certificat }] : [];
    delete f.certificat;
  }
  return e;
}
export const migrer = (e: Etat): Etat => migrerAudits(completer(e) as Etat);
