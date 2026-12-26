# Système broker

Le système de travail quotidien d'un broker (alimentaire, hygiène, emballage) : clients, fournisseurs, produits, lots, contrôles, problèmes, documents et pilotage, au même endroit.

Il est pensé pour des consultants qui l'installent et le règlent chez leur client, avec la certification IFS Broker v3.2 comme objectif. L'application ne recopie pas la norme : la conformité vient du travail de tous les jours.

> **Version d'essai.** L'entreprise, les personnes et les certificats de l'exemple sont inventés. N'y mettez pas encore de vraies données de client : voir [Limites actuelles](#limites-actuelles).

![Accueil](docs/accueil.png)

## Démarrer

Il faut [Node.js](https://nodejs.org) 22.12 ou plus récent, et Edge ou Chrome.

```bash
git clone https://github.com/Visitune/systeme-broker.git
cd systeme-broker
npm install
npm run build
```

Ouvrez ensuite `dist/index.html` par un double-clic. Ce fichier contient toute l'application : il marche sans Internet et peut être envoyé tel quel à un collègue.

Pour partir d'un système vide : **Réglages > Données et sauvegarde > Préparer un système vide**.

## Ce que l'on peut faire

| Partie | Contenu |
|---|---|
| **Fournisseurs** | Pièces demandées selon l'activité, le produit, le pays, le certificat et les risques. Demande prête en français ou en anglais. Certificats vérifiés, évaluations proposées d'après les faits. |
| **Risques** | Diagrammes, étude des dangers avant et après la mesure, fraude, malveillance, vue d'ensemble par produit. |
| **Traçabilité** | Une page par lot : son chemin, ses quantités, ses contrôles. Retrait et exercices guidés. |
| **Affaires** | Demande du client comparée à ce que le fournisseur accepte, point par point. |
| **Contrôles** | Plan, analyses avec tendances, blocages et libérations. |
| **Documents** | 28 textes à adapter, versions, relecture, approbation, lecture confirmée. Un fichier fait ailleurs peut être joint. |
| **Enregistrements** | 32 registres figés à la signature. Chaque formulaire s'adapte, et on peut créer les siens. |
| **Pilotage** | Politique, objectifs, revue de direction, formations, audit interne annuel, actions. |
| **Consultant** | Les 101 points de la norme (numéros seuls) reliés à leurs preuves. |

Les sorties PDF passent par la fenêtre d'impression du navigateur.

| | |
|---|---|
| ![Pièces à obtenir](docs/pieces.png) | ![Certificats](docs/certificats.png) |
| ![Vue d'ensemble des risques](docs/synthese.png) | ![Chemin d'un lot](docs/lot.png) |

## Données

Tout reste dans le navigateur du poste (IndexedDB). L'application n'envoie rien sur Internet.

- Chaque fiche a son numéro de révision, et un journal note qui a changé quoi.
- Les fichiers joints font 25 Mo au plus chacun.
- La sauvegarde est un fichier ZIP. **La restaurer remplace tout** le contenu du poste.

## Limites actuelles

- **Pas de partage** : chaque poste a ses propres données.
- **Pas de mot de passe** : on choisit son nom dans une liste, donc une signature ne prouve pas qui a signé.
- **Textes à relire** : les procédures, dangers, limites et seuils sont des propositions. Un consultant qualifié doit les valider pour chaque client.
- **Pas testé** : Chrome et l'impression sur papier.

## Prochaines étapes

- [ ] Synchronisation avec un dossier OneDrive par client, avec un choix en cas de conflit
- [ ] Comptes, droits d'accès et signatures protégées
- [ ] Import de listes existantes
- [ ] Aide IA facultative pour rédiger et comparer
- [ ] Relecture complète par l'équipe de consultants
- [ ] Mise en ligne

## Développer

| Commande | Rôle |
|---|---|
| `npm run dev` | Lancer en développement |
| `npm test` | Tests des règles, du stockage et de la couverture |
| `npm run build` | Vérifier les types et construire `dist/index.html` |
| `npm run essai` | Parcours automatiques dans Edge, après la construction |

```
src/metier/      règles, registres, types : sans affichage
src/ecrans/      pages de l'application
src/outils/      diagrammes, risques, éditeur de texte, impression
src/stockage/    IndexedDB, révisions, sauvegarde ZIP
src/demo/        entreprise fictive, textes de départ, système vide
src/consultant/  seul endroit où figurent les numéros de la norme
tests/           tests, parcours et simulations de huit brokers, audit blanc
docs/            analyse de couverture
```

Construit avec React, TypeScript, Vite, React Flow et TipTap.

### Règles du projet
1. **Ne jamais déposer ici** de données de client, de sauvegarde ZIP ni de texte officiel d'une norme.
2. Les numéros de la norme restent dans `src/consultant/`. Un test le vérifie.
3. Un changement de structure des données s'accompagne d'une reprise des anciennes dans `src/metier/migration.ts`.
4. Une fiche signée ou un document approuvé ne se modifie jamais : on crée une nouvelle version.

## Droits

Aucune licence n'est accordée pour l'instant : le code est visible, mais tous les droits sont réservés.

Projet indépendant, sans lien avec IFS Management GmbH ni approbation de sa part. IFS est une marque de son propriétaire. Le texte de la norme n'est pas inclus : il se télécharge sur le [site officiel](https://www.ifs-certification.com).
