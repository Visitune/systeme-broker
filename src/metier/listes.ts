import type { ConditionPiece, PieceLivraison, Referentiel, ReglePiece, Secteur, TypeFournisseur } from './types';

/** Listes de départ, toutes modifiables dans les réglages. */
export const REFERENTIELS: Referentiel[] = [
  ...['IFS Food', 'IFS Broker', 'IFS Logistics', 'IFS HPC', 'IFS PACsecure', 'IFS Wholesale / Cash & Carry', 'BRCGS Food', 'BRCGS Packaging', 'BRCGS Agents & Brokers', 'BRCGS Storage & Distribution', 'BRCGS Consumer Products', 'FSSC 22000', 'SQF', 'GLOBALG.A.P.', 'ISO/IEC 17025'].map((nom) => ({ nom, reconnu: true })),
  ...['ISO 22000 seule', 'ISO 9001', 'IFS Progress (évaluation, pas un certificat)', 'Autre, non reconnu'].map((nom) => ({ nom, reconnu: false })),
];
export const PIECES_LIVRAISON: PieceLivraison[] = [
  { nom: 'Commande', si: 'toujours' }, { nom: 'Bon de livraison', si: 'toujours' }, { nom: 'Document de transport', si: 'toujours' }, { nom: 'Facture', si: 'toujours' }, { nom: "Photo d'étiquette", si: 'toujours' },
  { nom: "Preuve d'origine", si: 'import' }, { nom: 'Document de douane', si: 'import' }, { nom: 'Relevé de température', si: 'froid' },
];
export const CONDITIONS: Record<ConditionPiece, string> = {
  toujours: 'Toujours', responsabilite: 'Produit sous notre responsabilité', 'sans-certificat': 'Pas de certificat valable', 'risque-eleve': 'Au moins un risque élevé', fraude: 'Risque de fraude moyen ou élevé', 'hors-ue': "Hors de l'Union européenne",
};
export const TYPES_FOURNISSEUR: TypeFournisseur[] = ['Fabricant', 'Transporteur', 'Entrepôt', 'Laboratoire'];
export const SECTEURS: Secteur[] = ['Aliment', 'Hygiène et beauté', 'Emballage', 'Autre'];
const F: TypeFournisseur[] = ['Fabricant'], L: TypeFournisseur[] = ['Transporteur', 'Entrepôt'];
const p = (id: string, nom: string, en: string, types: TypeFournisseur[], si: ConditionPiece, mois: number, pourquoi: string, controle: string, secteur?: Secteur): ReglePiece => ({ id, nom, en, types, si, mois, pourquoi, controle, ...(secteur ? { secteur } : {}) });
export const REGLES_PIECES: ReglePiece[] = [
  p('questionnaire', 'Questionnaire fournisseur', 'Supplier questionnaire', ['Fabricant', 'Transporteur', 'Entrepôt', 'Laboratoire'], 'toujours', 24, 'Connaître son activité, ses sites et ses contacts', 'Toutes les questions ont une réponse, sites et sous-traitants compris. Numéro de nuit donné.'),
  p('engagement', 'Engagement qualité signé', 'Signed quality agreement', F, 'toujours', 36, 'Ses obligations sont écrites', 'Signé par une personne qui en a le pouvoir. Aucune clause barrée.'),
  p('spec', 'Spécification signée de chaque produit', 'Signed specification for each product', F, 'toujours', 36, 'Il s’engage sur le produit exact que nous vendons', 'Même version que la nôtre, limites et allergènes compris.'),
  p('haccp', 'Étude de risques du fabricant (résumé)', 'Hazard study summary (HACCP for food)', F, 'toujours', 12, 'Prouver que les dangers sont maîtrisés chez lui', 'Notre produit et son procédé sont dans l’étude. Date de revue de moins d’un an.'),
  p('emballage', "Déclaration de conformité de l'emballage", 'Packaging declaration of compliance', F, 'responsabilite', 24, 'L’emballage convient au produit', 'Le matériau, l’usage, la température et le pays correspondent au produit.'),
  p('fraude', 'Étude et plan antifraude', 'Food fraud assessment and plan', F, 'toujours', 12, 'Chaque fabricant étudie ce risque', 'L’étude porte sur les ingrédients de notre produit, pas sur un modèle vide.'),
  p('defense', 'Mesures contre la malveillance', 'Product defence plan', ['Fabricant', 'Transporteur', 'Entrepôt'], 'toujours', 12, 'Protéger le produit contre un acte volontaire', 'Un responsable est nommé. Accès, visiteurs et chargements sont traités.'),
  p('tracabilite', 'Dernier test de traçabilité et de retrait', 'Latest traceability and recall test', F, 'responsabilite', 12, 'Retrouver un lot jusqu’aux matières premières', 'Date de moins d’un an, quantités comparées, durée indiquée.'),
  p('allergenes', 'Allergènes : liste et risque de mélange', 'Allergen list and cross-contact statement', F, 'responsabilite', 12, 'Étiquette juste', 'Liste complète pour le site et pour la ligne utilisée.', 'Aliment'),
  p('analyses', 'Plan d’analyses et derniers résultats', 'Test plan and latest results', F, 'responsabilite', 12, 'Limites respectées dans la durée', 'Résultats sur notre produit, laboratoire accrédité pour la méthode.'),
  p('audit', 'Rapport d’audit récent, à défaut de certificat', 'Recent audit report, if no certificate', F, 'sans-certificat', 12, 'Remplacer l’assurance donnée par un certificat', 'Auditeur qualifié. Sécurité, traçabilité, HACCP et bonnes pratiques vus. Écarts suivis.'),
  p('autorisation', "Autorisation d'exercer ou numéro d'agrément", 'Operating licence or approval number', F, 'sans-certificat', 24, 'Activité légale dans son pays', 'Numéro retrouvé sur la liste de l’autorité.'),
  p('authenticite', "Analyse d'authenticité", 'Authenticity test', F, 'fraude', 12, 'Risque de fraude moyen ou élevé', 'Méthode adaptée à la fraude redoutée. Échantillon pris sur notre lot.'),
  p('quantites', 'Bilan des quantités de matières', 'Mass balance', F, 'fraude', 12, 'Il ne vend pas plus qu’il n’achète', 'Entrées, sorties et rendement se tiennent.'),
  p('origine', 'Preuve d’origine des matières', 'Proof of raw material origin', F, 'fraude', 12, 'Origine annoncée au client', 'Le document cite le lot ou la récolte.'),
  p('import', "Documents d'importation et règles du pays", 'Import documents and local legal requirements', F, 'hors-ue', 12, 'Loi du pays d’achat et du pays de vente', 'Certificat officiel si exigé. Limites européennes respectées, pas seulement celles du pays.'),
  p('social', 'Conditions de travail et environnement', 'Social and environmental commitment', F, 'toujours', 36, 'Tenir notre engagement de durabilité', 'Engagement signé ou audit social. Pas d’alerte connue.'),
  p('fds', 'Fiche de données de sécurité', 'Safety data sheet', F, 'toujours', 24, 'Usage et transport sans danger', 'Version récente, langue du pays de vente.', 'Hygiène et beauté'),
  p('bpf', 'Preuve des bonnes pratiques de fabrication', 'Proof of good manufacturing practice', F, 'toujours', 12, 'Fabrication maîtrisée des produits d’hygiène', 'Site et ligne de notre produit couverts.', 'Hygiène et beauté'),
  p('rapport-secu', 'Rapport de sécurité et notification du produit', 'Product safety report and notification', F, 'responsabilite', 24, 'Obligation légale des cosmétiques', 'Formule identique à la nôtre, évaluateur nommé.', 'Hygiène et beauté'),
  p('migration', 'Essais de migration', 'Migration test report', F, 'toujours', 24, 'Rien ne passe de l’emballage au produit', 'Type d’aliment, durée et température proches de l’usage réel.', 'Emballage'),
  p('cdc', 'Cahier des charges transport signé', 'Signed transport requirements', ['Transporteur'], 'toujours', 36, 'Nos règles de transport sont acceptées', 'Température, propreté, scellés, sous-traitance et alerte acceptés.'),
  p('cdc-stock', 'Cahier des charges stockage signé', 'Signed storage requirements', ['Entrepôt'], 'toujours', 36, 'Nos règles de stockage sont acceptées', 'Zone de blocage, rotation, nuisibles et accès acceptés.'),
  p('sous-traitants', 'Liste des sous-traitants', 'List of subcontractors', L, 'toujours', 12, 'Aucun transport ou stockage caché', 'Chaque sous-traitant accepte les mêmes règles.'),
  p('hygiene', 'Plan de nettoyage et de lutte contre les nuisibles', 'Cleaning and pest control records', L, 'toujours', 12, 'Produit protégé', 'Derniers passages datés, défauts corrigés.'),
  p('assurance', "Attestation d'assurance", 'Insurance certificate', L, 'toujours', 12, 'Marchandise couverte', 'Valeur et type de marchandise couverts.'),
  p('accreditation', 'Attestation et liste d’accréditation', 'Accreditation certificate and scope', ['Laboratoire'], 'toujours', 12, 'Méthodes reconnues', 'Chaque analyse demandée figure dans la liste, pour ce type de produit.'),
];
/** Pays de l'Union européenne, comme on les écrit dans les fiches. */
const UE = ['allemagne', 'autriche', 'belgique', 'bulgarie', 'chypre', 'croatie', 'danemark', 'espagne', 'estonie', 'finlande', 'france', 'grece', 'hongrie', 'irlande', 'italie', 'lettonie', 'lituanie', 'luxembourg', 'malte', 'pays-bas', 'pologne', 'portugal', 'republique tcheque', 'tchequie', 'roumanie', 'slovaquie', 'slovenie', 'suede'];
export const simple = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase().trim().replace(/\s+/g, ' ');
export const horsUE = (pays: string) => !!pays.trim() && !UE.some((x) => simple(pays).includes(x));
