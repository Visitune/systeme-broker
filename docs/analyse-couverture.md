# Analyse de couverture : cinq brokers simulés

Pour les consultants. Entreprises, clients et produits sont fictifs. Les numéros renvoient aux points suivis dans « Contrôle du consultant ».

## Résultat

Cinq brokers partent d'un système vide et déroulent leur travail à l'écran, dans Edge.

| Broker | Ce qui est éprouvé | Avant | Après |
|---|---|---|---|
| A. Marque de distributeur | Limites différentes par client, analyses exigées, retrait réel pendant un exercice | 17 sur 36 | 36 sur 36 |
| B. Importateur | Fabricant sans certificat, accord du client, douane, veille | 7 sur 12 | 12 sur 12 |
| C. Fruits et légumes | Vingt petits lots, analyses selon les quantités, réclamation répétée | 7 sur 13 | 13 sur 13 |
| D. Hygiène et emballage | Ce qui ne s'applique pas, emballage modifié | 6 sur 9 | 9 sur 9 |
| E. Négociant à deux personnes | Année complète, jusqu'à l'audit et à la revue | 13 sur 17 | 18 sur 18 |

Les deux colonnes ne se comparent pas exactement : certains échecs du départ venaient du script de simulation, corrigé ensuite, et quelques vérifications ont été durcies ou ajoutées.

Seul E déroule une année entière. Chez lui, le seul point sans preuve à la fin est 2.2.2, les accès. A, B, C et D éprouvent surtout leurs situations propres.

## Corrigé : points éliminatoires

| Point | Ce qui n'allait pas | Maintenant |
|---|---|---|
| 4.2.2 | La demande d'un client remplaçait celle des autres | Une spécification par client et par fournisseur |
| 4.2.2 | « Accepté » était un simple clic | Date, personne et preuve ; fichier obligatoire pour l'accord écrit du client |
| 4.6.1 | Stock saisi à la main, faux écarts | Stock calculé, plus un comptage daté |
| 4.6.1 | On pouvait livrer plus que le stock, ou depuis un fournisseur bloqué | Refusé ; exception écrite par la qualité ou la direction pour les règles qui le permettent |
| 5.2.2 | Une analyse exigée pouvait être oubliée | Demande notée chez le client, comparée au plan, vérifiée à la livraison |
| 5.5.2 | Un exercice ouvert empêchait un vrai retrait | Plusieurs retraits possibles, le réel en premier |
| 5.5.2 | Un exercice vide comptait comme réussi | Étapes, quantités, conclusion et améliorations nécessaires |
| 5.7.2 | Un problème se terminait sans cause ni preuve | Cause, preuve, résultat, réponse au client et envoi au fournisseur |

Découvert pendant la simulation : une décision « Détruire » ou « Renvoyer » rendait le lot livrable, et supprimer la fiche de blocage le débloquait sans trace. Seule une libération signée libère un lot.

## Corrigé : autres points

- Affaires : réponse « non », refus motivé, demandes au transport et au stockage.
- Analyse mauvaise : blocage du lot et information de chaque client livré, préparés en deux clics.
- Réclamations : jugement, réponse, répétition signalée sur douze mois.
- Prestataires : certificat valable, ou contrat qui prévoit la malveillance.
- Emballage et étiquette modifiés : premier lot, ancien stock et accord demandés.
- Veille : « modifier les risques » ne se signe que si une étude ou un contrôle a vraiment changé.
- À revoir : permanence à venir, nouveau prestataire, changement de nom ou d'adresse.

## Lire le contrôle du consultant

- **À compléter** : la preuve existe pour une partie seulement. Les noms manquants s'affichent.
- **Aucun cas à ce jour** : la situation ne s'est pas présentée. À confirmer avec l'équipe.
- **Ne s'applique pas** : écarté avec une raison signée. Impossible pour un point éliminatoire.
- **Exceptions écrites** : règles dépassées volontairement. À juger une par une.

## Ce qui reste

1. **Accès par personne et mots de passe (2.2.2)** : pas construits. Chacun choisit son nom, donc une signature ou une exception ne prouve pas encore qui l'a faite.
2. **Synchronisation** entre postes, import de listes, aide IA.
3. **Limites d'analyse** : elles se comparent toutes seules si elles sont chiffrées dans la même unité. Sinon, une personne doit comparer.
4. **Règles à faire valider** : textes, seuils, pièces demandées et répartition des 101 points sont des propositions.
5. **Pas mesuré** : nombre de clics, temps de saisie et compréhension des mots par chaque métier. Il faut de vrais utilisateurs.
6. **Pas essayé** : Chrome, vraie imprimante.

Une preuve présente n'est pas une preuve suffisante. Ces simulations ne remplacent ni un audit blanc par un consultant IFS, ni l'essai par un vrai broker.

## Refaire les essais

```
npm run build
npm test
npm run essai
npm run brokers
npm run audit-blanc
```
