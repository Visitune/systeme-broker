import { migrer as migrerAudits } from './audit';
import { BIBLIOTHEQUE } from './bibliotheque';
import { PIECES_LIVRAISON, REFERENTIELS, REGLES_PIECES } from './listes';
import { aujourdhui } from './regles';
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
  e.identite ??= { societe: e.societe ?? '', adresse: e.profil?.adresse ?? '' }; e.nonApplicables ??= {};
  // L'ancien stock saisi à la main devient un comptage daté du jour de la reprise.
  if (Array.isArray(e.lots)) for (const l of e.lots as (Etat['lots'][number] & { stock?: number })[]) if (l.stock !== undefined) {
    const livre = (e.livraisons ?? []).filter((x) => x.lot === l.numero).reduce((t, x) => t + x.quantite, 0);
    l.compte ??= { date: aujourdhui(), par: 'Reprise des données', quantite: l.stock, livre, sorti: 0 }; delete l.stock;
  }
  return e;
}
export const migrer = (e: Etat): Etat => migrerAudits(completer(e) as Etat);
