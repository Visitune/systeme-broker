import { registres } from './metier/registres';

export interface Rubrique { id: string; titre: string; groupe: 'Au quotidien' | 'Pilotage' | 'Références'; onglets: [string, string][] }
const reg = (id: string): [string, string][] => registres().filter((r) => r.rubrique === id).map((r) => [`r/${r.id}`, r.titre]);
export const rubriques = (): Rubrique[] => [
  { id: 'clients', titre: 'Clients', groupe: 'Au quotidien', onglets: [['clients', 'Dossiers'], ...reg('clients')] },
  { id: 'fournisseurs', titre: 'Fournisseurs', groupe: 'Au quotidien', onglets: [['fournisseurs', 'Dossiers'], ['fournisseurs/pieces', 'Pièces à obtenir'], ['fournisseurs/certificats', 'Certificats'], ...reg('fournisseurs')] },
  { id: 'produits', titre: 'Produits', groupe: 'Au quotidien', onglets: [['produits', 'Dossiers'], ...reg('produits')] },
  { id: 'affaires', titre: 'Affaires et livraisons', groupe: 'Au quotidien', onglets: [['affaires', 'Affaires et livraisons'], ['lots', 'Lots'], ...reg('affaires')] },
  { id: 'controles', titre: 'Contrôles et analyses', groupe: 'Au quotidien', onglets: reg('controles') },
  { id: 'qualite', titre: 'Problèmes et actions', groupe: 'Au quotidien', onglets: [['qualite', 'Problèmes'], ['qualite/actions', 'Actions'], ['qualite/bilan', 'Bilan des réclamations']] },
  { id: 'direction', titre: 'Direction', groupe: 'Pilotage', onglets: [['direction', 'Engagement'], ['direction/revue', 'Revue de direction'], ...reg('direction')] },
  { id: 'equipe', titre: 'Équipe et formation', groupe: 'Pilotage', onglets: [['equipe', 'Organigramme'], ['equipe/formations', 'Tableau des formations'], ...reg('equipe')] },
  { id: 'risques', titre: 'Risques', groupe: 'Pilotage', onglets: [['systeme/synthese', 'Vue d’ensemble'], ['systeme/diagrammes', 'Diagrammes'], ['systeme/risques', 'Étude de risques'], ...reg('risques')] },
  { id: 'audits', titre: 'Audit interne', groupe: 'Pilotage', onglets: [] },
  { id: 'crise', titre: 'Crise', groupe: 'Pilotage', onglets: [['crise', 'Fiche de crise'], ['crise/exercices', 'Retraits et exercices'], ...reg('crise')] },
  { id: 'documents', titre: 'Documents', groupe: 'Références', onglets: [] },
  { id: 'enregistrements', titre: 'Enregistrements', groupe: 'Références', onglets: [] },
  { id: 'reglages', titre: 'Réglages', groupe: 'Références', onglets: [['reglages', 'Entreprise'], ['reglages/formulaires', 'Formulaires'], ['reglages/fournisseurs', 'Pièces et référentiels'], ['reglages/risques', 'Bibliothèque de dangers'], ['reglages/audits', 'Audit interne'], ['reglages/donnees', 'Données et sauvegarde'], ['reglages/journal', 'Journal']] },
];
export const accueilDe = (r: Rubrique) => r.onglets[0]?.[0] ?? r.id;
export function rubriqueDe(route: string): Rubrique | undefined {
  const [a, b] = route.split('/');
  if (a === 'r') return rubriques().find((r) => r.id === registres().find((x) => x.id === b)?.rubrique);
  if (a === 'livraisons') return rubriques().find((r) => r.id === 'affaires');
  if (a === 'lots') return rubriques().find((r) => r.id === 'affaires');
  if (a === 'systeme') return rubriques().find((r) => r.id === 'risques');
  if (a === 'retrait') return rubriques().find((r) => r.id === 'crise');
  return rubriques().find((r) => r.id === a);
}
