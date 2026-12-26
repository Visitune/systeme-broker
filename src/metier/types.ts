export type Id = string;
/** Date ISO, ex. 2026-12-26 */
export type Jour = string;

export interface Contact { nom: string; role: string; tel: string; email: string; urgence: string }
export interface Trace { date: Jour; qui: string; texte: string }

export interface Certificat {
  id: Id; referentiel: string; reconnu: boolean; couvre: Id[]; echeance: Jour; fichier: string;
  numero?: string; organisme?: string; perimetre?: string; site?: string; emis?: Jour;
  /** Contrôle d'authenticité auprès de l'organisme ou de sa base publique. */
  verifie?: { date: Jour; par: string; ou: string }; suspendu?: string;
}
export interface AccordClient { clientId: Id; produitId: Id; date: Jour; fichier: string; fin?: Jour; conditions?: string }
export interface Piece {
  nom: string; pourquoi: string; date?: Jour; fichier?: string; expire?: Jour; demandee?: Jour;
  avis?: { date: Jour; par: string; ok: boolean; note: string }; sansObjet?: string; anciennes?: { date: Jour; fichier?: string; expire?: Jour }[];
}
export type TypeFournisseur = 'Fabricant' | 'Transporteur' | 'Entrepôt' | 'Laboratoire';
export type Secteur = 'Aliment' | 'Hygiène et beauté' | 'Emballage' | 'Autre';
export type ConditionPiece = 'toujours' | 'responsabilite' | 'sans-certificat' | 'risque-eleve' | 'fraude' | 'hors-ue';
/** Une pièce à demander, et dans quel cas. Modifiable dans les réglages. */
export interface ReglePiece { id: Id; nom: string; en: string; pourquoi: string; controle: string; types: TypeFournisseur[]; si: ConditionPiece; secteur?: Secteur; mois: number }
export interface Referentiel { nom: string; reconnu: boolean }
export interface PieceLivraison { nom: string; si: 'toujours' | 'import' | 'froid' }

export interface Fournisseur {
  archive?: boolean;
  id: Id; nom: string; type: TypeFournisseur; pays: string;
  produits: Id[]; contact: Contact;
  sites?: { nom: string; adresse: string; activite: string }[]; contacts?: Contact[];
  certificats: Certificat[]; accords: AccordClient[]; pieces: Piece[];
  risques: { nom: string; niveau: 'Faible' | 'Moyen' | 'Élevé'; motif: string; mesure?: string }[]; risquesVus?: { date: Jour; par: string };
  decision: { statut: 'approuve' | 'en-cours' | 'bloque'; date: Jour; par: string; motif: string };
  journal: Trace[];
}

/** Analyse qu'un client exige par écrit. */
export interface DemandeAnalyse { id: Id; produitId: Id; parametre: string; limite: string; rythme: string; quantite?: string }
export interface Client { archive?: boolean; id: Id; nom: string; type: string; contact: Contact; exigences: string[]; analyses?: DemandeAnalyse[]; sansAnalyses?: { date: Jour; par: string } }

export interface LigneSpec { id: Id; libelle: string; client: string; fournisseur: string; accord?: Preuve }
/** Réponse écrite ou appel noté : qui, quand, comment. */
export interface Preuve { date: Jour; par: string; note?: string; fichier?: string }
export interface VersionSpec { version: number; date: Jour; par: string; motif: string; spec: LigneSpec[] }
/** Ce qu'un client précis demande, et ce que ce fournisseur a accepté pour lui. */
export interface SpecClient { clientId: Id; fournisseurId: Id; version: number; spec: LigneSpec[]; anciennes: VersionSpec[] }
export interface Produit {
  archive?: boolean; anciennesSpecs?: VersionSpec[]; parClient?: SpecClient[];
  id: Id; nom: string; responsabilite: 'complete' | 'revente'; marque: string; origine: string; famille: string;
  secteur?: Secteur; froid?: boolean; unite: string; dureeVie: string; versionSpec: number; spec: LigneSpec[];
}

export type EtatLigne = 'a-transmettre' | 'transmis' | 'accepte' | 'refuse' | 'derogation';
export interface LigneAffaire { id: Id; libelle: string; demande: string; actuel: string; etat: EtatLigne; preuve?: Preuve }
export interface DemandePrestataire { id: Id; fournisseurId: Id; demande: string; envoyee?: Jour; preuve?: Preuve }
export interface Affaire {
  id: Id; titre: string; clientId: Id; produitId: Id; fournisseurId: Id; ouverte: Jour; motif: string;
  faisabilite: { question: string; ok: boolean; non?: string }[]; lignes: LigneAffaire[]; prestataires?: DemandePrestataire[]; validee?: Jour; refusee?: { date: Jour; par: string; motif: string }; journal: Trace[];
}

/** Règle non respectée, expliquée et signée par une personne habilitée. */
export interface Exception { date: Jour; par: string; motif: string; regles: string[] }
export interface Lot { numero: string; produitId: Id; fournisseurId: Id; achete: number; compte?: { date: Jour; par: string; quantite: number; livre: number; sorti: number }; sorties?: { date: Jour; par: string; quantite: number; motif: string }[]; exception?: Exception; fabrique?: Jour; limite?: Jour; origine?: string; usine?: string; matieres?: string; commande?: string }
export interface Livraison {
  id: Id; date: Jour; lot: string; clientId: Id; quantite: number; transporteurId: Id; temperature?: string; pieces: string[]; fichiers?: Record<string, string>; sansObjet?: string[]; references?: string; scelle?: string; exception?: Exception;
}

export interface Action { id: Id; texte: string; qui: string; pour: Jour; faite?: Jour; preuve?: string; verifierLe?: Jour; efficace?: boolean }
export interface Probleme {
  id: Id; type: 'Réclamation client' | 'Produit non conforme' | 'Défaut fournisseur' | "Constat d'audit" | 'Contrôle ou analyse' | 'Exercice' | 'Décision de direction' | 'Objectif manqué';
  date: Jour; titre: string; gravite: 'Gêne' | 'Sérieux' | 'Santé'; clientId?: Id; livraisonId?: Id;
  description: string; causes: string[]; actions: Action[]; clos?: Jour;
  lot?: string; fournisseurId?: Id; categorie?: string; jugement?: Preuve & { fondee: boolean }; reponse?: Preuve; envoiFournisseur?: Preuve; origine?: string; journal: Trace[];
}

export interface Retrait {
  id: Id; lot: string; exercice: boolean; motif: string; debut: string; fin?: string;
  etapes: { texte: string; faite?: string; sans?: string }[]; retrouve: Record<Id, number>;
  appels?: Record<Id, { quand: string; par: string }>; conclusion?: string; ameliorer?: string; par?: string; finPar?: string; fiches?: Id[]; problemeId?: Id;
}

export type TypeNoeud = 'debut' | 'etape' | 'decision' | 'transport' | 'stockage';
export interface Noeud { id: Id; type: TypeNoeud; label: string; acteur: string; responsable: string; x: number; y: number }
export interface Lien { id: Id; source: Id; target: Id; sortie: string; entree: string; label: string }
export interface Diagramme { id: Id; nom: string; version: number; noeuds: Noeud[]; liens: Lien[] }

export interface Danger {
  id: Id; etapeId: Id; famille: string; type: 'Biologique' | 'Chimique' | 'Physique' | 'Allergène' | 'Radioactif' | 'Mauvais usage'; texte: string;
  gravite: number; probabilite: number; justification: string; mesure: string; limite: string; preuveLimite: string; surveillance: string; siEcart: string;
  responsable?: string; frequence?: string; verification?: string;
  /** Probabilité quand la mesure fonctionne. */
  apres?: number;
  /** Trois questions pour classer la mesure. */
  questions?: { suite?: boolean; mesurable?: boolean }; liens?: string[];
}
export interface VersionEtude { date: Jour; par: string; etapes: Record<Id, string>; dangers: Danger[]; cadre?: Record<string, string> }
export type ModeleDanger = Pick<Danger, 'type' | 'texte' | 'mesure' | 'limite' | 'preuveLimite' | 'surveillance'> & { secteur?: Secteur; siEcart?: string };
/** `fichiers` : étude faite ailleurs (cabinet, fabricant, tableur) et gardée ici. */
export interface Etude { diagrammeId: Id; dangers: Danger[]; cadre?: Record<string, string>; fichiers?: { fichier: string; date: Jour; par: string; note: string }[]; versions?: VersionEtude[]; validee?: { date: Jour; par: string; etapes: Record<Id, string> } }

export type EtatVersion = 'Brouillon' | 'En relecture' | 'En vigueur' | 'Archivé';
/** `fige` : texte tel qu'approuvé, noms remplis. Il ne change plus jamais. */
export interface VersionDocument { n: number; etat: EtatVersion; texte: string; fige?: string; motif: string; auteur: string; date: Jour; approuvePar?: string; approuveLe?: Jour; fichier?: string; dessins?: Record<string, string> }
export interface DocumentSysteme { id: Id; code: string; titre: string; sujet: string; genre: 'Engagement' | 'Manuel' | 'Mode de travail' | 'Modèle' | 'Document externe'; responsable: string; pour: string[]; revue: Jour; versions: VersionDocument[]; lus: { qui: string; version: number; date: Jour }[]; /** Relectures sans changement de texte. */ relectures?: { date: Jour; par: string; version: number }[] }
export interface VersionFiche { valeurs: Record<string, string>; date: Jour; par: string; motif: string; champs?: Champ[] }
export interface Fiche { id: Id; registre: string; valeurs: Record<string, string>; creee: Jour; par: string; signee?: { date: Jour; par: string }; corrections: VersionFiche[]; champs?: Champ[] }
export interface PointAudit { id: string; texte: string; resultat?: 'oui' | 'ecart' | 'so'; note?: string; problemeId?: Id }
/** Une étape copie son sujet : changer les réglages ne modifie jamais un audit terminé. */
export interface SectionAudit { theme: Id; titre: string; responsable: string; risque: Theme['risque']; pourquoi: string; exemple: Theme['exemple']; test: string; auditeur: string; date?: Jour; exemples: string[]; vu: string; points: PointAudit[] }
export interface Audit { id: Id; titre: string; prevu: Jour; fait?: Jour; externe: string; sections: SectionAudit[]; conclusion: string; transmisA: string[] }
export interface Revue { id: Id; date: Jour; participants: string[]; avis: Record<string, string>; faits: Record<string, string[]>; conclusion: string; signee?: { date: Jour; par: string }; problemeId?: Id }
export interface Personne { id: Id; nom: string; role: string; autresRoles?: string[]; suppleant: string; tel: string }
export interface Remarque { date: string; page: string; texte: string }

export type TypeChamp = 'texte' | 'long' | 'date' | 'nombre' | 'choix' | 'oui' | 'note' | 'fichier' | 'personnes' | 'personne' | 'client' | 'fournisseur' | 'produit' | 'lot' | 'livraison' | 'programme';
/** min, max et alerte : un résultat hors limite propose d'ouvrir un problème. */
export interface Champ { id: string; nom: string; type: TypeChamp; requis?: boolean; options?: string[]; aide?: string; liste?: boolean; masque?: boolean; min?: number; max?: number; alerte?: boolean; poids?: number }
/** Réglage d'un registre fourni, ou registre créé par le client. */
export interface Formulaire { id: Id; rubrique: string; titre: string; aide: string; qui: string; garder: string; document: string; champs: Champ[] }
export interface Theme { id: Id; titre: string; responsable: string; risque: 'Fort' | 'Normal'; pourquoi: string; exemple: '' | 'affaire' | 'fournisseur' | 'produit' | 'lot' | 'probleme' | 'retrait' | 'developpement' | 'personne' | 'document'; test: string; points: { id: string; texte: string }[] }
export interface Profil { adresse: string; activite: string; stockage: string }
export interface Etat {
  societe: string; moi: string; profil: Profil; formulaires: Formulaire[]; themes: Theme[]; anciens: Personne[]; etapesRetrait: string[]; sauvegarde?: string;
  bibliotheque: ModeleDanger[]; reglesPieces: ReglePiece[]; referentiels: Referentiel[]; piecesLivraison: PieceLivraison[];
  /** Version des textes fournis déjà proposée à ce client. */
  textes: number;
  /** Nom et adresse connus de l'organisme certificateur. */
  identite: { societe: string; adresse: string }; nonApplicables: Record<string, { motif: string; par: string; date: Jour }>;
  equipe: Personne[]; clients: Client[]; fournisseurs: Fournisseur[]; produits: Produit[];
  affaires: Affaire[]; lots: Lot[]; livraisons: Livraison[]; problemes: Probleme[]; retraits: Retrait[];
  diagrammes: Diagramme[]; etudes: Etude[]; documents: DocumentSysteme[]; fiches: Fiche[]; audits: Audit[]; revues: Revue[]; besoins: Record<string, Id[]>; remarques: Remarque[];
}
