// Broker fictif. Sociétés, personnes, numéros et documents sont inventés.
import { VERSION_TEXTES } from './documents';
import { BIBLIOTHEQUE, CADRE } from '../metier/bibliotheque';
import { PIECES_LIVRAISON, REFERENTIELS, REGLES_PIECES } from '../metier/listes';
import { dansNJours as j, etapesDe } from '../metier/regles';
import { remplir } from '../metier/systeme';
import { THEMES } from '../metier/themes';
import { documentsDemo } from './documents';
import { auditsDemo, BESOINS, fichesDemo, revuesDemo } from './fiches';
import type { Danger, Diagramme, Etat, Lien, Livraison, Lot, Noeud, Piece, TypeNoeud } from '../metier/types';

const n = (id: string, type: TypeNoeud, label: string, acteur: string, responsable: string, x: number, y: number): Noeud => ({ id, type, label, acteur, responsable, x, y });
const l = (source: string, target: string, label = '', sortie = 'b', entree = 't'): Lien => ({ id: `${source}-${target}`, source, target, label, sortie, entree });

export const ACTEURS = ['Broker', 'Fournisseur', 'Transporteur', 'Entrepôt', 'Client'];

export const MODELES: { nom: string; aide: string; noeuds: Noeud[]; liens: Lien[] }[] = [
  {
    nom: 'Achat-revente avec entrepôt', aide: 'Le produit passe par un entrepôt sous-traité.',
    noeuds: [
      n('d', 'debut', 'Demande du client', 'Client', 'Achats', 0, 0), n('f', 'etape', 'Vérifier la faisabilité', 'Broker', 'Achats', 0, 125),
      n('s', 'etape', 'Transmettre la spécification', 'Broker', 'Achats', 0, 250), n('p', 'etape', 'Fabriquer et conditionner', 'Fournisseur', 'Fournisseur', 0, 375),
      n('t1', 'transport', "Transport vers l'entrepôt", 'Transporteur', 'Logistique', 0, 500), n('e', 'stockage', 'Stockage', 'Entrepôt', 'Logistique', 0, 625),
      n('c', 'decision', 'Lot conforme ?', 'Broker', 'Qualité', 0, 750), n('b', 'etape', 'Bloquer le lot', 'Entrepôt', 'Qualité', 290, 765),
      n('t2', 'transport', 'Livraison au client', 'Transporteur', 'Logistique', 0, 910), n('x', 'debut', 'Réception par le client', 'Client', 'Client', 0, 1035),
    ],
    liens: [l('d', 'f'), l('f', 's'), l('s', 'p'), l('p', 't1'), l('t1', 'e'), l('e', 'c'), l('c', 't2', 'oui'), l('c', 'b', 'non', 'r', 'l'), l('t2', 'x')],
  },
  {
    nom: 'Livraison directe', aide: 'Le fournisseur livre directement le client.',
    noeuds: [
      n('d', 'debut', 'Commande du client', 'Client', 'Achats', 0, 0), n('a', 'etape', 'Commander au fournisseur', 'Broker', 'Achats', 0, 125),
      n('p', 'etape', 'Préparer le lot', 'Fournisseur', 'Fournisseur', 0, 250), n('t', 'transport', 'Transport direct', 'Transporteur', 'Logistique', 0, 375), n('x', 'debut', 'Réception par le client', 'Client', 'Client', 0, 500),
    ],
    liens: [l('d', 'a'), l('a', 'p'), l('p', 't'), l('t', 'x')],
  },
  {
    nom: 'Import hors Union européenne', aide: 'Avec transport maritime et douane.',
    noeuds: [
      n('d', 'debut', 'Besoin confirmé', 'Broker', 'Achats', 0, 0), n('p', 'etape', 'Fabriquer et analyser', 'Fournisseur', 'Fournisseur', 0, 125),
      n('m', 'transport', 'Transport maritime', 'Transporteur', 'Logistique', 0, 250), n('o', 'etape', 'Douane et contrôles officiels', 'Broker', 'Logistique', 0, 375),
      n('e', 'stockage', "Stockage en attente d'analyse", 'Entrepôt', 'Qualité', 0, 500), n('c', 'decision', 'Analyse conforme ?', 'Broker', 'Qualité', 0, 625),
      n('b', 'etape', 'Bloquer et décider', 'Broker', 'Qualité', 290, 640), n('t', 'transport', 'Livraison au client', 'Transporteur', 'Logistique', 0, 785),
    ],
    liens: [l('d', 'p'), l('p', 'm'), l('m', 'o'), l('o', 'e'), l('e', 'c'), l('c', 't', 'oui'), l('c', 'b', 'non', 'r', 'l')],
  },
  {
    nom: 'Marque propre', aide: 'Le broker conçoit le produit avec un fabricant.',
    noeuds: [
      n('d', 'debut', 'Idée ou demande', 'Client', 'Achats', 0, 0), n('r', 'etape', 'Définir recette et emballage', 'Broker', 'Qualité', 0, 125), n('i', 'etape', 'Essai de fabrication', 'Fournisseur', 'Fournisseur', 0, 250),
      n('v', 'decision', 'Essai validé ?', 'Broker', 'Qualité', 0, 375), n('p', 'etape', 'Fabriquer', 'Fournisseur', 'Fournisseur', 0, 535), n('t', 'transport', 'Livraison au client', 'Transporteur', 'Logistique', 0, 660),
    ],
    liens: [l('d', 'r'), l('r', 'i'), l('i', 'v'), l('v', 'p', 'oui'), l('v', 'r', 'non', 'r', 'r'), l('p', 't')],
  },
];


/** Lots plus anciens : ils donnent une tendance aux analyses. */
export const ANCIENS: [string, number][] = [['VAL-2188', 260], ['VAL-2207', 205], ['VAL-2236', 150], ['VAL-2259', 95]];
const piece = (nom: string, recu: number, fin: number, fichier: string): Piece => ({ nom, pourquoi: REGLES_PIECES.find((r) => r.nom === nom)?.pourquoi ?? '', date: j(recu), expire: j(fin), fichier, avis: { date: j(Math.min(0, recu + 2)), par: 'Karim Benali', ok: true, note: '' } });

export const ETAPES_RETRAIT = ['Réunir l’équipe de crise', 'Bloquer le stock à l’entrepôt et chez le fournisseur', 'Prévenir chaque client par téléphone, puis par écrit', 'Prévenir les autorités si la santé est en jeu', 'Récupérer les quantités et les réponses des clients', 'Informer l’organisme certificateur (3 jours ouvrés au plus)', 'Décider du devenir des produits'];

export function donneesDemo(): Etat {
  const m = MODELES[0];
  const flux: Diagramme = { id: 'flux', nom: 'Flux principal : conserves et huiles', version: 3, noeuds: structuredClone(m.noeuds), liens: structuredClone(m.liens) };
  const danger = (id: string, etapeId: string, i: number, gravite: number, probabilite: number, justification: string, siEcart: string, plus: Partial<Danger> = {}, famille = 'Conserves'): Danger => ({ id, etapeId, famille, ...BIBLIOTHEQUE[i], gravite, probabilite, justification, siEcart, ...plus });
  const contact = (nom: string, role: string, tel: string, email: string, urgence: string) => ({ nom, role, tel, email, urgence });
  const e: Etat = {
    societe: 'Comptoir Albérac (fictif)', moi: 'Karim Benali', formulaires: [], themes: structuredClone(THEMES), anciens: [], etapesRetrait: [...ETAPES_RETRAIT], bibliotheque: structuredClone(BIBLIOTHEQUE), reglesPieces: structuredClone(REGLES_PIECES), referentiels: structuredClone(REFERENTIELS), piecesLivraison: structuredClone(PIECES_LIVRAISON), textes: VERSION_TEXTES,
    profil: { adresse: '1 rue de l’Exemple, 00000 Ville', activite: 'Nous achetons des conserves, des huiles et des épices, et nous les vendons à des distributeurs, des grossistes et des transformateurs. Nous vendons sous notre marque et sous la marque de clients.', stockage: "Nous n'avons ni entrepôt ni camion : ces services sont confiés à des prestataires." },
    equipe: [
      { id: 'cm', nom: 'Claire Morel', role: 'Direction', suppleant: 'Sofia Lopez', tel: '01 99 00 10 01' },
      { id: 'kb', nom: 'Karim Benali', role: 'Qualité', suppleant: 'Claire Morel', tel: '01 99 00 10 02' },
      { id: 'sl', nom: 'Sofia Lopez', role: 'Achats', suppleant: 'Hugo Petit', tel: '01 99 00 10 03' },
      { id: 'hp', nom: 'Hugo Petit', role: 'Logistique', suppleant: 'Sofia Lopez', tel: '01 99 00 10 04' },
    ],
    clients: [
      { id: 'lorval', nom: 'Enseigne Lorval', type: 'Distributeur, marque client', contact: contact('Anne Rivet', 'Qualité marque propre', '01 99 00 20 01', 'qualite@lorval.example', '06 39 98 20 99'), exigences: ['Fournisseurs certifiés, sinon accord écrit', 'Analyse de pesticides toutes les 40 tonnes', 'Sel des tomates limité à 0,8 %', 'Échantillon témoin conservé par lot'], analyses: [{ id: 'da-1', produitId: 'tomate', parametre: 'Pesticides', limite: '80 % de la limite légale', rythme: 'Toutes les 40 tonnes', quantite: '4000' }] },
      { id: 'tadier', nom: 'Grossiste Tadier', type: 'Grossiste restauration', contact: contact('Marc Tadier', 'Gérant', '01 99 00 21 01', 'contact@tadier.example', '06 39 98 21 99'), exigences: ['Livraison avant 10 h', 'Durée de vie restante : 12 mois au moins'], analyses: [{ id: 'da-2', produitId: 'huile', parametre: 'Authenticité et acidité', limite: '0,8 % d’acidité', rythme: 'Chaque lot' }] },
      { id: 'mirepin', nom: 'Traiteur Mirepin', type: 'Transformateur', contact: contact('Lina Aubry', 'Achats', '01 99 00 22 01', 'achats@mirepin.example', ''), exigences: ['Fiche allergènes à jour'], sansAnalyses: { date: j(-200), par: 'Sofia Lopez' } },
    ],
    fournisseurs: [
      {
        id: 'valmora', nom: 'Conserverie Valmora', type: 'Fabricant', pays: 'Espagne', produits: ['tomate', 'poivron'],
        contact: contact('Elena Ruiz', 'Responsable qualité', '+34 900 000 101', 'calidad@valmora.example', '+34 900 000 199'),
        sites: [{ nom: 'Usine de Lorca (fictive)', adresse: 'Polígono 4, Murcia', activite: 'Conserves de légumes, lignes 2 et 3' }], contacts: [contact('Jorge Mena', 'Responsable sécurité du site', '+34 900 000 102', 'seguridad@valmora.example', '')],
        certificats: [{ id: 'cv1', referentiel: 'IFS Food', reconnu: true, couvre: ['tomate'], echeance: j(24), fichier: 'IFS_Valmora.pdf', numero: 'EX-10244', organisme: 'Certif Exemple', perimetre: 'Légumes pelés en boîte métallique', site: 'Usine de Lorca (fictive)', emis: j(-341), verifie: { date: j(-335), par: 'Karim Benali', ou: 'Base publique du référentiel' } }], accords: [],
        pieces: [
          piece('Questionnaire fournisseur', -210, 520, 'Questionnaire_Valmora.pdf'), piece('Engagement qualité signé', -400, 695, 'Contrat_Valmora.pdf'), piece('Spécification signée de chaque produit', -300, 795, 'Specs_Valmora.pdf'),
          piece('Étude de risques du fabricant (résumé)', -210, 155, 'Risques_Valmora.pdf'), piece("Déclaration de conformité de l'emballage", -90, 640, 'Emballage_boite_4-4.pdf'), piece('Dernier test de traçabilité et de retrait', -325, 40, 'Tracabilite_Valmora.pdf'),
          piece('Allergènes : liste et risque de mélange', -210, 155, 'Allergenes_Valmora.pdf'), { ...piece('Étude et plan antifraude', -30, 335, 'Antifraude_Valmora.pdf'), avis: { date: j(-28), par: 'Karim Benali', ok: false, note: 'Le poivron n’est pas étudié' } },
          { nom: 'Mesures contre la malveillance', pourquoi: 'Protéger le produit contre un acte volontaire', demandee: j(-12) }, { ...piece('Plan d’analyses et derniers résultats', -4, 361, 'Analyses_Valmora.pdf'), avis: undefined },
        ],
        risques: [
          { nom: 'Sécurité du produit', niveau: 'Moyen', motif: 'Conserve : stérilisation maîtrisée par le fabricant' }, { nom: 'Origine', niveau: 'Faible', motif: 'Une seule région, connue' },
          { nom: 'Fraude', niveau: 'Moyen', motif: "Origine de la tomate déjà falsifiée dans d'autres filières" }, { nom: 'Malveillance', niveau: 'Faible', motif: 'Site clos, réponse à compléter' },
        ],
        decision: { statut: 'approuve', date: j(-205), par: 'Karim Benali', motif: 'Dossier complet et deux premiers lots conformes.' },
        journal: [{ date: j(-205), qui: 'Karim Benali', texte: 'Fournisseur approuvé.' }, { date: j(-31), qui: 'Sofia Lopez', texte: 'Appel : le renouvellement du certificat est prévu, audit déjà passé.' }],
      },
      {
        id: 'lindaro', nom: 'Aceitera Lindaro', type: 'Fabricant', pays: 'Espagne', produits: ['huile'], contact: contact('Pablo Nieto', 'Directeur', '+34 900 000 201', 'info@lindaro.example', ''),
        sites: [{ nom: 'Moulin Lindaro (fictif)', adresse: 'Jaén', activite: 'Mise en bidon d’huile d’olive' }],
        certificats: [], accords: [{ clientId: 'tadier', produitId: 'huile', date: j(-120), fichier: 'Accord_Tadier_huile.pdf', fin: j(245), conditions: 'Analyse d’authenticité à chaque lot' }],
        pieces: [piece('Questionnaire fournisseur', -130, 600, 'Questionnaire_Lindaro.pdf'), piece('Engagement qualité signé', -128, 967, 'Contrat_Lindaro.pdf'), piece('Spécification signée de chaque produit', -120, 975, 'Specs_Lindaro.pdf'), piece('Étude de risques du fabricant (résumé)', -45, 320, 'Risques_Lindaro.pdf'), piece("Analyse d'authenticité", -40, 325, 'Authenticite_huile.pdf'), piece('Étude et plan antifraude', -95, 270, 'Antifraude_fr-huile.pdf'), piece('Rapport d’audit récent, à défaut de certificat', -110, 255, 'Audit_Lindaro.pdf')],
        risques: [{ nom: 'Sécurité du produit', niveau: 'Faible', motif: 'Produit stable' }, { nom: 'Origine', niveau: 'Moyen', motif: 'Mélange de plusieurs récoltes' }, { nom: 'Fraude', niveau: 'Élevé', motif: "L'huile d'olive est souvent coupée ou déclassée" }, { nom: 'Malveillance', niveau: 'Faible', motif: 'Petit site familial' }],
        decision: { statut: 'approuve', date: j(-118), par: 'Karim Benali', motif: "Approuvé pour le client ayant donné son accord, avec analyse d'authenticité par lot." }, journal: [{ date: j(-118), qui: 'Karim Benali', texte: 'Approuvé avec contrôles renforcés.' }],
      },
      {
        id: 'karimel', nom: 'Épices Karimel', type: 'Fabricant', pays: 'Inde', produits: ['paprika'], contact: contact('R. Nair', 'Export', '+91 00000 00301', 'export@karimel.example', ''),
        certificats: [{ id: 'ck1', referentiel: 'BRCGS Food', reconnu: true, couvre: ['paprika'], echeance: j(190), fichier: 'BRCGS_Karimel.pdf' }], accords: [], pieces: [{ nom: 'Questionnaire fournisseur', date: j(-300), fichier: 'Questionnaire_Karimel.pdf', pourquoi: 'Demandé à tous' }],
        risques: [{ nom: 'Sécurité du produit', niveau: 'Élevé', motif: 'Germes et colorants interdits possibles' }, { nom: 'Fraude', niveau: 'Élevé', motif: 'Ajout de colorant' }],
        decision: { statut: 'bloque', date: j(-15), par: 'Claire Morel', motif: 'Colorant non autorisé trouvé dans le dernier lot.' }, journal: [{ date: j(-15), qui: 'Claire Morel', texte: 'Fournisseur bloqué, information envoyée par écrit.' }],
      },
      {
        id: 'borealis', nom: 'Transports Borealis', type: 'Transporteur', pays: 'France', produits: [], contact: contact('Service exploitation', 'Permanence', '01 99 00 30 01', 'exploitation@borealis.example', '06 39 98 30 99'),
        certificats: [{ id: 'cb1', referentiel: 'IFS Logistics', reconnu: true, couvre: [], echeance: j(260), fichier: 'IFS_Borealis.pdf', numero: 'EX-88120', organisme: 'Certif Exemple', perimetre: 'Transport routier, température ambiante', emis: j(-105), verifie: { date: j(-100), par: 'Hugo Petit', ou: 'Base publique du référentiel' } }], accords: [], pieces: [piece('Cahier des charges transport signé', -150, 945, 'CDC_Borealis.pdf'), piece('Questionnaire fournisseur', -150, 580, 'Questionnaire_Borealis.pdf'), piece('Mesures contre la malveillance', -100, 265, 'Etude_borealis.pdf'), piece("Attestation d'assurance", -340, 25, 'Assurance_Borealis.pdf'), piece('Liste des sous-traitants', -400, -35, 'Affretes_Borealis.pdf')],
        risques: [{ nom: 'Température', niveau: 'Faible', motif: 'Produits à température ambiante' }, { nom: 'Sous-traitance', niveau: 'Moyen', motif: 'Affrètement occasionnel, à déclarer' }],
        decision: { statut: 'approuve', date: j(-149), par: 'Hugo Petit', motif: 'Certifié, cahier des charges signé.' }, journal: [],
      },
      {
        id: 'ferrand', nom: 'Laboratoire Ferrand (fictif)', type: 'Laboratoire', pays: 'France', produits: [], contact: contact('Service clients', 'Laboratoire', '01 99 00 40 01', 'labo@ferrand.example', '06 39 98 40 99'),
        certificats: [{ id: 'cf1', referentiel: 'ISO/IEC 17025', reconnu: true, couvre: [], echeance: j(410), fichier: 'Accreditation_Ferrand.pdf', numero: 'EX-1-0007', organisme: 'Accréditeur Exemple', perimetre: 'Résidus, microbiologie, corps gras', verifie: { date: j(-60), par: 'Karim Benali', ou: 'Site de l’accréditeur' } }], accords: [],
        pieces: [piece('Attestation et liste d’accréditation', -60, 305, 'Accreditation_Ferrand.pdf'), piece('Questionnaire fournisseur', -200, 530, 'Questionnaire_Ferrand.pdf')],
        risques: [{ nom: 'Résultat faux ou tardif', niveau: 'Faible', motif: 'Méthodes accréditées, essais entre laboratoires' }],
        decision: { statut: 'approuve', date: j(-198), par: 'Karim Benali', motif: 'Accrédité pour chaque analyse que nous demandons.' }, journal: [],
      },
    ],
    produits: [
      {
        id: 'tomate', nom: 'Tomates pelées 4/4', responsabilite: 'complete', marque: 'Marque client Lorval', origine: 'Espagne', famille: 'Conserves', unite: 'cartons', dureeVie: '36 mois', versionSpec: 4,
        spec: [{ id: 'sel', libelle: 'Sel', client: '1,0 % maximum', fournisseur: '1,0 % maximum' }, { id: 'poids', libelle: 'Poids net égoutté', client: '480 g', fournisseur: '480 g' }, { id: 'origine', libelle: 'Origine des tomates', client: 'Espagne', fournisseur: 'Espagne' }, { id: 'metal', libelle: 'Détection de métaux', client: 'Inox 2,5 mm', fournisseur: 'Inox 2,5 mm' }, { id: 'pest', libelle: 'Pesticides', client: '80 % de la limite légale', fournisseur: '80 % de la limite légale' }],
      },
      { id: 'poivron', nom: 'Poivrons grillés bocal', responsabilite: 'complete', marque: 'Marque propre Albérac', origine: 'Espagne', famille: 'Conserves', unite: 'cartons', dureeVie: '24 mois', versionSpec: 1, spec: [{ id: 'ph', libelle: 'pH', client: '4,2 maximum', fournisseur: '4,2 maximum' }] },
      { id: 'huile', nom: "Huile d'olive vierge extra 5 L", responsabilite: 'complete', marque: 'Marque propre Albérac', origine: 'Espagne', famille: 'Huiles', unite: 'bidons', dureeVie: '18 mois', versionSpec: 2, spec: [{ id: 'acid', libelle: 'Acidité', client: '0,8 % maximum', fournisseur: '0,8 % maximum' }] },
      { id: 'paprika', nom: 'Paprika doux 1 kg', responsabilite: 'complete', marque: 'Marque propre Albérac', origine: 'Inde', famille: 'Épices', unite: 'sacs', dureeVie: '24 mois', versionSpec: 1, spec: [{ id: 'col', libelle: 'Colorants ajoutés', client: 'Aucun', fournisseur: 'Aucun' }] },
    ],
    affaires: [{
      id: 'a-041', titre: 'Lorval modifie ses tomates pelées', clientId: 'lorval', produitId: 'tomate', fournisseurId: 'valmora', ouverte: j(-3), motif: 'Nouvelle spécification reçue par e-mail (version 5).',
      faisabilite: [{ question: 'Avons-nous compris toute la demande ?', ok: true }, { question: 'Le délai demandé est-il tenable ?', ok: true }, { question: "L'étiquette doit-elle changer ? Si oui, est-ce prévu ?", ok: false }, { question: 'Les analyses prévues suffisent-elles encore ?', ok: true }],
      lignes: [
        { id: 'sel', libelle: 'Sel', demande: '0,8 % maximum', actuel: '1,0 % maximum', etat: 'a-transmettre' }, { id: 'metal', libelle: 'Détection de métaux', demande: 'Inox 2,0 mm', actuel: 'Inox 2,5 mm', etat: 'a-transmettre' },
        { id: 'poids', libelle: 'Poids net égoutté', demande: '480 g', actuel: '480 g', etat: 'a-transmettre' }, { id: 'origine', libelle: 'Origine des tomates', demande: 'Espagne', actuel: 'Espagne', etat: 'a-transmettre' }, { id: 'pest', libelle: 'Pesticides', demande: '80 % de la limite légale', actuel: '80 % de la limite légale', etat: 'a-transmettre' },
      ], journal: [{ date: j(-3), qui: 'Sofia Lopez', texte: 'Spécification version 5 reçue du client.' }],
    }],
    lots: [
      { numero: 'VAL-2291', produitId: 'tomate', fournisseurId: 'valmora', achete: 1200, compte: { date: j(-2), par: 'Hugo Petit', quantite: 180, livre: 1008, sorti: 0 }, usine: 'Usine de Lorca (fictive), ligne 2', fabrique: j(-48), limite: j(1047), origine: 'Tomates de Murcie, récolte de l’année', matieres: 'Tomates T-551 et T-552, boîtes B-9031, sel S-77', commande: 'A-3310' }, { numero: 'VAL-2304', produitId: 'tomate', fournisseurId: 'valmora', achete: 800, compte: { date: j(-2), par: 'Hugo Petit', quantite: 500, livre: 300, sorti: 0 }, usine: 'Usine de Lorca (fictive), ligne 2', fabrique: j(-20), limite: j(1075), origine: 'Tomates de Murcie, récolte de l’année', matieres: 'Tomates T-560, boîtes B-9044, sel S-77', commande: 'A-3344' }, { numero: 'LIN-077', produitId: 'huile', fournisseurId: 'lindaro', achete: 300, compte: { date: j(-2), par: 'Hugo Petit', quantite: 60, livre: 240, sorti: 0 }, usine: 'Moulin Lindaro (fictif)', fabrique: j(-52), limite: j(490), origine: 'Olives de Jaén', commande: 'A-3318' },
      ...ANCIENS.map(([n, il]): Lot => ({ numero: n, produitId: 'tomate', fournisseurId: 'valmora', achete: 600, usine: 'Usine de Lorca (fictive), ligne 2', fabrique: j(-il - 22), limite: j(1073 - il), origine: 'Tomates de Murcie' })),
    ],
    livraisons: [
      { id: 'L-1180', date: j(-26), lot: 'VAL-2291', clientId: 'lorval', quantite: 640, transporteurId: 'borealis', references: 'Commande LV-7781', scelle: 'S-20911', pieces: ['Commande', 'Bon de livraison', 'Document de transport', 'Facture', "Photo d'étiquette"] },
      { id: 'L-1184', date: j(-22), lot: 'VAL-2291', clientId: 'tadier', quantite: 260, transporteurId: 'borealis', pieces: ['Commande', 'Bon de livraison', 'Facture'] },
      { id: 'L-1191', date: j(-14), lot: 'VAL-2291', clientId: 'mirepin', quantite: 108, transporteurId: 'borealis', pieces: ['Commande', 'Bon de livraison'] },
      { id: 'L-1202', date: j(-6), lot: 'VAL-2304', clientId: 'lorval', quantite: 300, transporteurId: 'borealis', pieces: ['Commande', 'Bon de livraison', 'Document de transport', 'Facture', "Photo d'étiquette"] },
      ...ANCIENS.map(([n, il], i): Livraison => ({ id: `L-11${40 + i}`, date: j(-il), lot: n, clientId: 'lorval', quantite: 600, transporteurId: 'borealis', pieces: ['Commande', 'Bon de livraison', 'Document de transport', 'Facture', "Photo d'étiquette"] })),
      { id: 'L-1196', date: j(-10), lot: 'LIN-077', clientId: 'tadier', quantite: 240, transporteurId: 'borealis', pieces: ['Commande', 'Bon de livraison', 'Facture'] },
    ],
    problemes: [{
      id: 'P-018', type: 'Réclamation client', date: j(-34), titre: 'Boîtes cabossées à la réception', gravite: 'Gêne', clientId: 'tadier', livraisonId: 'L-1184', description: '12 cartons écrasés, palette mal filmée.',
      causes: ['Les cartons ont bougé pendant le trajet', "La palette n'était filmée qu'une fois", 'La consigne de filmage ne figure pas au cahier des charges'],
      categorie: 'Emballage abîmé', jugement: { date: j(-33), par: 'Karim Benali', fondee: true, note: 'Photos claires, réserves au bon de livraison.' }, reponse: { date: j(-33), par: 'Hugo Petit', note: 'Avoir envoyé par e-mail.' },
      actions: [{ id: 'x1', texte: 'Ajouter le filmage au cahier des charges transport', qui: 'Logistique', pour: j(-20), faite: j(-21), preuve: 'CDC_Borealis_v2.pdf', verifierLe: j(-2) }], journal: [{ date: j(-34), qui: 'Hugo Petit', texte: 'Appel du client, photos reçues.' }],
    }],
    retraits: [], diagrammes: [flux],
    etudes: [{
      diagrammeId: 'flux', dangers: [
        danger('g1', 'p', 1, 4, 2, 'Fabricant certifié, aucun lot refusé en trois ans.', 'Bloquer le lot et prévenir le client', { apres: 1, questions: { suite: false, mesurable: true }, responsable: 'Fabricant, vérifié par la qualité', frequence: 'Chaque lot', verification: 'Bulletin lu par la qualité', liens: ['r/plan/pl-steril', 'piece:Étude de risques du fabricant (résumé)'] }), danger('g2', 'p', 2, 3, 3, 'Culture traitée, limites du client plus strictes que la loi.', "Bloquer, refaire l'analyse, demander l'accord du client", { apres: 2, questions: { suite: false, mesurable: true }, responsable: 'Qualité', frequence: 'Toutes les 40 tonnes', verification: 'Courbe des résultats relue chaque trimestre', liens: ['r/plan/pl-pest'] }),
        danger('g3', 's', 7, 4, 2, "Erreur déjà vue lors d'un changement de recette.", 'Suspendre la commande', { apres: 1, questions: { suite: false, mesurable: false }, responsable: 'Achats', frequence: 'À chaque affaire', verification: 'Une affaire relue par mois', liens: ['r/programmes/pg-spec', 'documents/PRO-02'] }), danger('g4', 't1', 5, 2, 3, 'Deux réclamations sur un an.', 'Réserves et tri à réception', { apres: 2, questions: { suite: false, mesurable: false }, responsable: 'Logistique', frequence: 'Chaque livraison', verification: 'Réclamations comptées chaque trimestre', liens: ['documents/MOD-03'] }),
        danger('g5', 'p', 3, 3, 2, 'Bidon métal, corps gras : migration possible.', 'Bloquer et demander un nouvel essai', { apres: 1, questions: { suite: false, mesurable: false }, responsable: 'Qualité', frequence: 'Une fois par an', verification: 'Déclaration comparée au bidon reçu', liens: ['r/emballages/emb-bidon'] }, 'Huiles'),
        danger('g6', 'e', 5, 2, 2, 'Bidons bosselés une fois cette année.', 'Mettre à part, trier, décider', { apres: 1, questions: { suite: false, mesurable: false }, responsable: 'Logistique', frequence: 'Chaque arrivée', verification: 'Blocages relus chaque trimestre', liens: ['documents/PRO-12'] }, 'Huiles'),
      ], cadre: Object.fromEntries(CADRE.map(([k]) => [k, { portee: 'Conserves et huiles à notre marque et à celle de clients. Les épices sont à étudier avant tout nouvel achat.', usage: 'Tout public. Personnes allergiques : aucune présence déclarée. Mauvais usage : chauffer la boîte fermée.', lois: 'Règles européennes sur l’hygiène, les contaminants, les résidus, l’étiquette et les matériaux au contact.', sources: 'Alertes européennes, guide de la profession, réclamations, études des fabricants.', terrain: 'Vérifié par Karim Benali et Hugo Petit à l’entrepôt, et en vidéo avec Valmora.' }[k]!])), validee: { date: j(-70), par: 'Karim Benali', etapes: etapesDe(flux) },
    }],
    documents: [], fiches: fichesDemo(), audits: [], revues: revuesDemo(), besoins: structuredClone(BESOINS),
    identite: { societe: 'Comptoir Albérac (fictif)', adresse: '1 rue de l’Exemple, 00000 Ville' }, nonApplicables: {}, remarques: [],
  };
  e.audits = auditsDemo(e);
  e.documents = documentsDemo((t) => remplir(t, e));
  return e;
}
