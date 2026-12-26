import { dansNJours } from '../metier/regles';
import { rolesDe } from '../metier/systeme';
import { nouvelAudit } from '../metier/audit';
import { THEMES } from '../metier/themes';
import type { Etat, Personne, Profil } from '../metier/types';
import { BIBLIOTHEQUE } from '../metier/bibliotheque';
import { PIECES_LIVRAISON, REFERENTIELS, REGLES_PIECES } from '../metier/listes';
import { ETAPES_RETRAIT, MODELES } from './donnees';
import { documentsNeufs, VERSION_TEXTES } from './documents';
import { BESOINS, programmesNeufs } from './fiches';

export const ROLES = ['Direction', 'Qualité', 'Achats', 'Logistique'];
/** Système d'un nouveau client : textes, formulaires et programme prêts, aucune donnée d'exemple. */
export function systemeNeuf(p: { societe: string; profil: Profil; equipe: Personne[]; modele: number; remarques?: Etat['remarques'] }): Etat {
  const m = MODELES[p.modele] ?? MODELES[0];
  return {
    societe: p.societe, profil: p.profil, equipe: p.equipe, moi: (p.equipe.find((x) => rolesDe(x).includes('Qualité')) ?? p.equipe[0]).nom, anciens: [], formulaires: [], themes: structuredClone(THEMES), etapesRetrait: [...ETAPES_RETRAIT], bibliotheque: structuredClone(BIBLIOTHEQUE), reglesPieces: structuredClone(REGLES_PIECES), referentiels: structuredClone(REFERENTIELS), piecesLivraison: structuredClone(PIECES_LIVRAISON), textes: VERSION_TEXTES, identite: { societe: p.societe, adresse: p.profil.adresse }, nonApplicables: {},
    clients: [], fournisseurs: [], produits: [], affaires: [], lots: [], livraisons: [], problemes: [], retraits: [], revues: [], remarques: p.remarques ?? [], besoins: structuredClone(BESOINS),
    diagrammes: [{ id: 'flux', nom: m.nom, version: 1, noeuds: structuredClone(m.noeuds), liens: structuredClone(m.liens) }], etudes: [{ diagrammeId: 'flux', dangers: [] }],
    documents: documentsNeufs(), fiches: programmesNeufs(),
    audits: [nouvelAudit({ equipe: p.equipe, fiches: [], besoins: BESOINS, themes: structuredClone(THEMES) }, 'audit-1', dansNJours(120))],
  };
}
