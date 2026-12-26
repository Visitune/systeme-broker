import { dansNJours as j } from '../metier/regles';
import type { DocumentSysteme } from '../metier/types';

// Textes rédigés par nos soins. Aucune phrase de référentiel. {{...}} est rempli avec les données de l'entreprise.
type D = [code: string, titre: string, sujet: string, genre: DocumentSysteme['genre'], responsable: string, pour: string, texte: string];
const T = 'Direction,Qualité,Achats,Logistique';
/** À augmenter quand les textes fournis changent : l'application propose alors de les reprendre. */
export const VERSION_TEXTES = 2;
export const TEXTES: D[] = [
['POL-01', 'Notre engagement', 'Direction', 'Engagement', 'Direction', T, `{{societe}} achète et revend des produits que d'autres fabriquent. Nos clients nous confient leur nom et la santé de leurs consommateurs. Voici ce que nous leur devons.

## Écouter nos clients
Nous écrivons ce que le client demande, nous vérifions que nous pouvons le tenir, puis nous le transmettons en entier à nos fournisseurs. Chaque réclamation reçoit une réponse.

## Vendre des produits sûrs, légaux et de qualité
Nous choisissons nos fournisseurs selon les risques. Nous connaissons la recette, la fabrication et les limites de chaque produit. En cas de doute, le produit est bloqué.

## Faire vivre une culture de sécurité
Chacun peut signaler un problème sans crainte, et chacun a le droit de bloquer un produit. La direction donne le temps, la formation et le budget nécessaires.

## Agir de façon responsable
Nous respectons les personnes qui travaillent pour nous et chez nos fournisseurs. Nous regroupons les transports, évitons le gaspillage et surveillons l'effet de nos achats sur l'environnement et les régions d'origine.

## Tenir parole
Cet engagement devient des objectifs mesurés. La direction les revoit chaque année avec l'équipe.

Signé : {{Direction}}, direction`],
['MAN-01', 'Comment nous travaillons', 'Direction', 'Manuel', 'Qualité', T, `Ce manuel donne la vue d'ensemble. Les détails sont dans les modes de travail cités.

## Notre métier
{{activite}}

## Ce que nous ne faisons pas nous-mêmes
Nous ne fabriquons pas. {{stockage}} Si cela change, la direction étudie d'abord la certification du stockage ou du transport.

## Le chemin d'un produit
[[diagramme]]

## Qui fait quoi
[[organigramme]]
- Direction : {{Direction}} porte l'engagement, les objectifs et les moyens.
- Qualité : {{Qualité}} tient le système, étudie les risques, bloque et libère.
- Achats : {{Achats}} suit les demandes des clients et les fournisseurs.
- Logistique : {{Logistique}} suit le transport, le stockage et les lots.

## Où trouver l'information
Tout est dans cette application : documents, enregistrements, dossiers. Il n'existe pas de copie officielle ailleurs.

## Les règles qui ne se discutent pas
- Pas de commande à un fournisseur non approuvé pour ce produit et ce client.
- Pas de changement sans accord écrit.
- Pas de libération sans décision signée.
- Un appel important laisse une trace écrite.`],
['PRO-01', 'Tenir les documents et les enregistrements', 'Documents', 'Mode de travail', 'Qualité', T, `Un document explique comment on travaille. Un enregistrement prouve ce qui a été fait.

## Créer ou modifier un document
1. Une personne écrit le texte et dit pourquoi il change.
2. Une autre personne le relit et l'approuve. L'auteur n'approuve pas son propre texte.
3. L'ancienne version est archivée, jamais effacée.
4. Les personnes concernées lisent la nouvelle version et le confirment.
5. Chaque document est relu au moins une fois par an.

## Documents venus de l'extérieur
Spécifications, certificats, lois et contrats sont classés dans le dossier concerné avec leur date. {{Qualité}} vérifie que la version utilisée est la dernière.
Un document fait avec un autre outil peut être joint tel quel. Il suit le même chemin : relecture, approbation, lecture par l'équipe.

## Tenir un enregistrement
- Il est rempli au moment des faits, par la personne qui les a vus.
- Une fois signé, il ne se modifie plus. Une correction garde l'ancienne valeur, la date, l'auteur et la raison.
- Les droits d'accès sont donnés personne par personne et retirés au départ d'un salarié.

## Durée de conservation
- La loi et les contrats des clients passent en premier.
- Sinon : durée de vie du produit plus un an au minimum.
- Produit sans durée de vie : cinq ans, car c'est le délai pendant lequel nous estimons qu'il peut encore être utilisé. {{Qualité}} revoit ce choix chaque année.

## Sauvegarde
Le dossier est copié chaque semaine à un autre endroit. Une restauration est essayée une fois par an.`],
['PRO-02', 'Répondre à une demande et conclure un contrat', 'Clients', 'Mode de travail', 'Achats', 'Achats,Qualité,Direction', `## Quand
Nouveau client, nouveau produit, nouveau pays, nouveau fournisseur, ou changement demandé.

## Étapes
1. Ouvrir une affaire et noter toute la demande : produit, analyses, étiquette, transport, certificats, échantillons, délais.
2. Vérifier avec {{Qualité}} et {{Logistique}} que tout est possible. Noter la réponse à chaque question.
3. Comparer, point par point, avec ce que le fournisseur a accepté.
4. Transmettre chaque écart au fournisseur et aux prestataires concernés, sans dévoiler le nom du client si celui-ci est confidentiel.
5. Attendre leur accord écrit. Un silence n'est pas un accord.
6. Si un point est refusé, demander l'accord écrit du client.
7. Signer le contrat, puis expliquer les clauses importantes à l'équipe.

## Changement en cours de contrat
Il est écrit, daté et envoyé à toutes les parties avant d'être appliqué.

## Marque d'un client
Ses conditions pour accepter un fournisseur sont demandées au départ et respectées.`],
['PRO-03', 'Gérer les spécifications, étiquettes et emballages', 'Produits', 'Mode de travail', 'Qualité', 'Qualité,Achats', `## Une spécification complète
Composition, allergènes, origine, procédé, limites microbiologiques, chimiques et physiques, poids, emballage, durée de vie, conservation, usage prévu, pays de vente et règles qui s'y appliquent.

## Créer ou changer
1. {{Qualité}} rédige à partir de la demande du client et de la loi des pays de vente.
2. Le fournisseur accepte par écrit.
3. Le client accepte avant le premier envoi si la version précédente avait été validée avec lui, ou s'il le demande.
4. La nouvelle version remplace l'ancienne partout. L'ancienne est archivée.
Le nom du fabricant n'apparaît pas dans la version client, sauf accord.

## Étiquette
Elle est contrôlée avant impression, sur le premier lot, puis au moins une fois par an sur un produit réel. On vérifie les mentions, la langue, le lot, la date, la lisibilité et la tenue de l'encre.

## Emballage
Chaque matériau a une description et une déclaration de conformité pour ce produit et ces pays. Sans règle précise, le fournisseur prouve par un essai qu'il convient.
Le fournisseur contrôle régulièrement qu'il utilise le bon emballage. Nous demandons cette preuve chaque année.

## Ancien stock
Lors d'un changement, la quantité restante est comptée, puis utilisée jusqu'à une date convenue ou détruite.`],
['PRO-04', 'Développer ou modifier un produit', 'Produits', 'Mode de travail', 'Qualité', 'Qualité,Achats,Direction', `Pour les produits à notre marque ou à celle d'un client.

## Étapes
1. Écrire les attentes : client, loi, usage, prix, durée de vie. Si le client impose la recette, chaque point est repris tel quel.
2. Étudier les dangers et la fraude possible sur chaque ingrédient.
3. Vérifier que le produit ne copie pas un brevet ou une marque.
4. Fixer avec le fabricant la recette, le procédé et les réglages.
5. Faire un essai sur la vraie ligne et analyser le résultat.
6. Confirmer la durée de vie par un essai, avec l'emballage et la conservation prévus.
7. Goûter en groupe, noter les avis et suivre les défauts.
8. Écrire les conseils de préparation et d'utilisation, avec les précautions pour le consommateur.
9. Contrôler l'étiquette.
10. Décider : lancer, refaire un essai ou abandonner. {{Direction}} signe.

Tous les résultats restent dans le dossier du projet, même en cas d'abandon.`],
['PRO-05', 'Choisir et suivre un fournisseur', 'Fournisseurs', 'Mode de travail', 'Achats', 'Achats,Qualité,Logistique', `Ces règles valent aussi pour les transporteurs, entrepôts et laboratoires.

## 1. Ouvrir le dossier
{{Achats}} note l'activité, chaque site de production, les contacts et le numéro d'urgence. Le site qui fabrique vraiment notre produit doit être connu, même si nous achetons à un intermédiaire.

## 2. Évaluer les risques
Quatre risques sont notés faible, moyen ou élevé, avec la raison et la mesure prévue : sécurité du produit, origine, fraude, malveillance.
Les zones d'origine sont surveillées : climat, pollution, crises, conditions de travail.

## 3. Demander les pièces
La liste est préparée par le système selon l'activité, le produit, le pays, le certificat et les risques. Une pièce sans objet est écartée avec sa raison.
1. Envoyer la demande en une seule fois, avec une date de réponse.
2. Classer chaque pièce reçue avec sa date de fin.
3. La lire. Une pièce reçue n'est pas une pièce vérifiée : {{Qualité}} note si elle est correcte ou à corriger.
4. Sans réponse, relancer après deux semaines, puis en parler à {{Direction}}.

## 4. Vérifier le certificat
- Le référentiel est dans notre liste de référentiels reconnus.
- L'adresse est celle du site de production.
- Le périmètre écrit couvre notre produit et son procédé.
- La date est valable, et le certificat n'est ni suspendu ni retiré.
- Il est contrôlé dans la base publique du référentiel ou auprès de l'organisme. La date et le lieu du contrôle sont notés.

## 5. Sans certificat adapté
Il faut l'accord écrit de chaque client concerné, produit par produit. Une clause générale de vente ne suffit pas. Les contrôles sont renforcés et un audit sur place est fait par une personne qualifiée. Il porte sur la sécurité, la traçabilité, l'étude des risques et les bonnes pratiques.
La preuve de l'étude des risques est toujours demandée. Pour un aliment, la méthode HACCP est attendue.

## 6. Décider
{{Qualité}} signe : approuvé, sous conditions ou bloqué. Un fournisseur bloqué ne peut pas être choisi.

## 7. Suivre
- Produits contrôlés à l'arrivée ou par analyse, selon le risque et la dernière note.
- Authenticité vérifiée pour les produits sensibles.
- Nouveau certificat demandé 90 jours avant la fin de l'ancien.
- Changement de site, de recette, d'origine ou de sous-traitant : annoncé avant, étudié, accepté ou refusé par écrit.

## 8. Évaluer
Au moins une fois par an, et tous les six mois si un risque est élevé. Une évaluation est aussi faite après un problème grave.

| Critère | Poids |
| Audits et certificats | 2 |
| Résultats des analyses et contrôles | 2 |
| Fiabilité et réclamations | 2 |
| Documents à jour | 1 |
| Respect des lois et des engagements | 1 |
| Service et délais | 1 |

Chaque critère est noté de 1 à 4 d'après les faits des douze derniers mois.
- À partir de 80 % : garder.
- De 55 à 79 % : garder avec des actions et une date.
- Moins de 55 % : arrêter, ou remettre à niveau sous contrôle avec l'accord écrit de {{Direction}}.
Le résultat est envoyé au fournisseur, et les actions demandées sont suivies.`],
['PRO-06', 'Transporter et stocker', 'Livraisons', 'Mode de travail', 'Logistique', 'Logistique,Qualité', `## Choisir le prestataire
Il est certifié pour cette activité, ou il signe notre cahier des charges. La sous-traitance est interdite sans notre accord. Son dossier est tenu comme celui d'un fournisseur.

## Ce que nous demandons
- Température convenue, relevée et conservée.
- Véhicule propre, sec, sans odeur ni produit dangereux.
- Chargement fermé, scellé ou surveillé.
- Allergènes et produits non alimentaires séparés.
- Alerte immédiate en cas d'accident, de vol ou de retard.

## Les pièces de chaque livraison
- Toujours : commande, bon de livraison, document de transport, facture et photo de l'étiquette.
- Produit venu de loin : preuve d'origine et document de douane.
- Produit froid ou surgelé : relevé de température du trajet complet.
Une pièce sans objet est notée comme telle. Les références et le numéro de scellé sont écrits.

## Ce que nous contrôlons
{{Logistique}} vérifie les relevés et les réserves de chaque livraison sensible, et un échantillon des autres. Pour un colis express, l'emballage doit protéger le produit pendant tout le trajet, retard compris.

## En cas de doute
Refuser ou mettre de côté, photographier, prévenir {{Qualité}}.`],
['PRO-07', 'Suivre les lots et garder les échantillons', 'Livraisons', 'Mode de travail', 'Qualité', 'Qualité,Logistique', `## Le principe
À partir d'un numéro de lot, nous retrouvons les matières, la fabrication, le transport, le stockage et tous les clients livrés. À partir d'un client, nous retrouvons le lot et le fournisseur.

## Ce que nous notons pour chaque lot
| Moment | Information |
| Achat | Numéro de lot, commande, quantité |
| Fabrication | Site, ligne, date, matières et emballages utilisés |
| Produit | Date limite, origine, allergènes, OGM si concerné |
| Livraison | Client, quantité, date, transporteur, scellé |
| Stock | Quantité et lieu |

La liste de tous les lots achetés est tenue à jour. Le numéro figure sur le produit, la commande et le bon de livraison.

## Si le lot change en route
Reconditionnement, mélange ou nouveau numéro : l'ancien et le nouveau numéro sont reliés avant la sortie.

## Test annuel
1. Tirer un lot au hasard, chez un fournisseur dont le risque est fort de préférence.
2. Le suivre dans les deux sens, transport compris.
3. Pour nos marques et celles des clients, remonter jusqu'à la dernière étape de fabrication et aux matières.
4. Comparer les quantités achetées, livrées et en stock. Expliquer tout écart.
5. Réunir les documents et noter le temps passé.
Un nouveau test est fait si le système change.

## Échantillons
Si le client le demande, le fournisseur garde un échantillon représentatif de chaque lot, dans de bonnes conditions, jusqu'à la fin de la durée de vie au moins.`],
['PRO-08', 'Contrôler et analyser les produits', 'Contrôles', 'Mode de travail', 'Qualité', 'Qualité,Achats', `## Construire le plan
Pour chaque produit, {{Qualité}} choisit les contrôles à partir des dangers, de la loi, de la fraude, de la note du fournisseur et des demandes du client. Une analyse exigée par un client est inscrite telle quelle, avec son rythme.

Le plan dit pour chaque contrôle : ce qu'on cherche, la limite de la loi, la limite du client si elle est plus sévère, la méthode, le laboratoire et le rythme. Le rythme est une date, une quantité livrée, ou les deux : le premier atteint déclenche l'analyse.

## Choisir le rythme
- Risque élevé ou fournisseur sans certificat : chaque lot, ou presque.
- Risque moyen : plusieurs fois par an.
- Risque faible et bons résultats : une fois par an.
Le rythme est augmenté après un mauvais résultat. Il ne baisse qu'après une série de bons résultats, avec une raison écrite.

## Prendre l'échantillon
Il représente le lot, porte son numéro et voyage à la bonne température. On note qui l'a pris, où et quand.

## Choisir le laboratoire
La méthode doit être accréditée ISO 17025. Il faut le vérifier dans la liste d'accréditation du laboratoire, pour cette analyse et ce produit. Sinon, les résultats sont comparés chaque année avec un laboratoire accrédité.

## Lire un résultat
1. {{Qualité}} le lit dès réception et le juge.
2. S'il est mauvais : bloquer le lot, prévenir le client si besoin, ouvrir un problème.
3. S'il approche de la limite, ou monte trois fois de suite : chercher pourquoi et renforcer le contrôle.
4. Tous les trois mois, regarder l'évolution des résultats sur les courbes.

## Mettre le plan à jour
Après une alerte, une fraude, un mauvais résultat ou un changement de produit, et au moins une fois par an.`],
['PRO-09', 'Étudier les risques', 'Risques', 'Mode de travail', 'Qualité', 'Qualité,Achats,Logistique', `## L'équipe
{{Qualité}} anime. Achats et logistique participent. Leurs connaissances sont notées. Une aide extérieure est appelée si une connaissance manque.

## Le cadre
Avant de noter les dangers, écrire : les produits et activités étudiés, l'usage prévu et les mauvais usages possibles, les personnes fragiles, les lois des pays d'achat et de vente, et les sources utilisées.

## Les étapes
Dessiner toutes les étapes et leurs liens, y compris celles des fournisseurs et prestataires. Vérifier le dessin sur le terrain, avec une date et un nom.

## Les dangers
Pour chaque étape et chaque famille de produits, chercher les dangers biologiques, chimiques, physiques, radioactifs, les allergènes et les mauvais usages. Partir de la bibliothèque, puis ajouter ce qui est propre au produit.

## La note
Gravité et probabilité vont de 1 à 4, sans tenir compte de la mesure. On les multiplie et on explique la note.
- Jusqu'à 3 : faible. Les règles habituelles suffisent.
- De 4 à 8 : moyen. Il faut une mesure.
- À partir de 9 : élevé. Il faut une mesure et une preuve solide.

## Classer la mesure
1. Une étape plus loin supprime-t-elle le danger ? Si oui, c'est elle qu'on surveille.
2. Sinon, peut-on mesurer une limite et réagir avant l'envoi du produit ? Si oui, c'est un point critique.
3. Si on ne peut pas mesurer tout de suite, c'est une mesure renforcée : on la vérifie plus souvent.

## Pour chaque mesure
- La limite, et ce qui permet de prouver qu'elle est la bonne : loi, étude, essai ou avis d'expert.
- Comment on la surveille, qui le fait, et à quel rythme.
- Ce qu'on fait, et ce que deviennent les produits, si la limite est dépassée.
- Comment on vérifie que la mesure fonctionne.
- Où est la preuve : contrôle, pièce du fournisseur, formation ou document.

## Juger le résultat
La probabilité est notée une seconde fois, avec la mesure en place. Si le risque reste élevé, il faut changer la mesure, le produit ou le fournisseur.

## Une étude faite ailleurs
L'étude d'un cabinet ou d'un fabricant peut être jointe. {{Qualité}} la lit et note ce qu'il faut en retenir.

## Revoir
Une fois par an, et à chaque changement de produit, de fournisseur, d'étape ou d'information. Un problème grave conduit aussi à une relecture. Chaque version validée est gardée.`],
['PRO-10', 'Se protéger de la fraude', 'Risques', 'Mode de travail', 'Qualité', 'Qualité,Achats', `## Responsable
{{Qualité}}, formé à ce sujet et soutenu par la direction.

## Étudier
Chaque produit, ingrédient et emballage acheté est étudié : substitution, faux étiquetage, ajout caché, contrefaçon.
Cinq questions sont notées de 1 à 4.

| Question | 1 | 4 |
| Est-ce déjà arrivé ? | Jamais signalé | Alertes récentes |
| Y a-t-il de l'argent à gagner ? | Prix bas et stable | Prix élevé ou en forte hausse |
| Est-ce facile à faire ? | Produit entier, visible | Poudre, liquide ou mélange |
| Y a-t-il beaucoup d'intermédiaires ? | Achat direct | Filière longue ou inconnue |
| Est-ce difficile à voir ? | Visible à l'œil | Analyse spéciale nécessaire |

- Jusqu'à 8 : faible.
- De 9 à 13 : moyen.
- À partir de 14 : élevé.
Chaque note est expliquée avec sa source : alertes, prix du marché, historique du fournisseur, analyses.

## Agir
Un risque moyen ou élevé a un plan : analyse d'authenticité, bilan des quantités, visite, preuve d'origine, fournisseur plus direct. Le plan dit qui vérifie, comment et quand. Si le résultat est mauvais, le lot est bloqué et le fournisseur est réévalué.

## Chez nos fournisseurs
Ils nous montrent leur propre étude et leur plan. {{Qualité}} vérifie que nos ingrédients y figurent.

## Revoir
Une fois par an, et après une alerte, une forte hausse de prix ou un changement de fournisseur.`],
['PRO-11', 'Se protéger de la malveillance', 'Risques', 'Mode de travail', 'Qualité', 'Qualité,Logistique', `Un acte volontaire peut viser le produit chez le fabricant, pendant le transport ou à l'entrepôt.

## Responsable
{{Qualité}} suit ce sujet pour nous. Chaque partenaire nomme son propre responsable.

## Ce que nous demandons à nos partenaires
- Des responsabilités écrites et un personnel formé à donner l'alerte.
- Une étude de leurs risques et un plan : accès, visiteurs, personnel, scellés, eau, produits chimiques, informatique.
- La liste des zones sensibles : cuves ouvertes, conditionnement, quais, stock de nuit.
- Le respect des obligations légales des pays de fabrication et de vente.
- Une alerte immédiate en cas d'intrusion ou de scellé brisé.

## Ce que nous faisons
1. {{Qualité}} lit ces éléments, donne son avis et demande les compléments.
2. Le numéro de scellé est comparé à l'arrivée pour les livraisons sensibles.
3. Chez nous, les accès informatiques sont personnels et retirés au départ d'un salarié.
4. Le dossier est revu une fois par an, et après tout incident.

Un scellé brisé conduit au blocage du lot.`],
['PRO-12', 'Bloquer et libérer un produit', 'Contrôles', 'Mode de travail', 'Qualité', T, `Toute personne peut demander un blocage. Seule {{Qualité}}, ou sa suppléance, peut libérer.

## Bloquer
1. Appeler l'entrepôt ou le fournisseur, puis écrire.
2. Le produit est mis à part et marqué « bloqué ».
3. Recevoir la confirmation écrite avec le lot et la quantité.
4. Évaluer le risque pour la santé et la loi.
5. Informer l'usine et les prestataires. Leur demander une correction immédiate.

## Décider
Libérer, trier ou retravailler, renvoyer, détruire. La preuve est jointe : analyse, tri, photo, certificat de destruction.

## Produit hors spécification
Il n'est pas vendu sous la marque concernée sans l'accord écrit de son propriétaire. Un produit dangereux n'est jamais libéré.

## Chez nos partenaires
Le contrat prévoit une zone et une méthode de blocage. Elles sont vérifiées lors de l'évaluation.`],
['PRO-13', 'Traiter une réclamation, un problème, une action', 'Problèmes', 'Mode de travail', 'Qualité', T, `## Noter
Réclamation, produit douteux, mauvais contrôle, remarque d'une autorité : tout problème est noté le jour même.

## Traiter
1. {{Qualité}} juge la gravité. Si la santé est en jeu, appliquer « Retirer un produit ».
2. Corriger tout de suite ce qui peut l'être, chez nous ou chez le fournisseur.
3. Prévenir le client et tout client touché par le même lot.
4. Chercher la cause en demandant plusieurs fois « pourquoi ? ».
5. Décider d'une action : quoi, qui, pour quand.
6. Garder la preuve qu'elle est faite.
7. Vérifier plus tard, au moins deux semaines après, que le problème n'est pas revenu. Sinon, recommencer.

## Bilan
Tous les trois mois, {{Qualité}} présente les réclamations par type, produit et fournisseur à la direction et aux personnes concernées. Un problème qui revient conduit à une action de fond.`],
['PRO-14', 'Gérer une crise et retirer un produit', 'Crise', 'Mode de travail', 'Qualité', T, `## Qui décide
{{Direction}} décide du retrait ou du rappel, avec {{Qualité}}. En leur absence, les suppléants décident. Une personne de permanence répond jour et nuit.

## L'équipe de crise
Direction, qualité, achats et logistique. Chaque membre est formé et connaît son rôle.

## Les situations prévues
Produit dangereux, alerte d'une autorité, fraude découverte, accident, vol, acte volontaire, panne informatique, fournisseur arrêté, rumeur dans la presse.

## Que faire
1. Appuyer sur « Retrait / rappel » et choisir le lot.
2. Bloquer le stock partout.
3. Appeler chaque client sans attendre, puis écrire.
4. Prévenir les autorités si la santé est en jeu.
5. Prévenir l'organisme certificateur dans les trois jours ouvrés.
6. Suivre les quantités retrouvées.
7. Décider du devenir des produits et chercher la cause.

## Communiquer
{{Direction}} est la seule voix vers la presse. Si le consommateur a déjà le produit, un avis est publié avec le client : produit, lot, danger, conduite à tenir, contact.

## Contacts et conseils
Les numéros des clients, fournisseurs, autorités, avocat et assurance sont dans « Crise ». Ils sont vérifiés deux fois par an et imprimés sur la fiche de crise.

## Exercice
Au moins un par an, sans prévenir, avec chronomètre. Les défauts deviennent des actions.`],
['PRO-15', 'Former et accompagner l’équipe', 'Équipe', 'Mode de travail', 'Direction', T, `## Savoir ce qu'il faut
Chaque poste a une fiche : missions, décisions, suppléance, connaissances. Les formations nécessaires dépendent de ce qu'une erreur peut causer sur le produit.

## Organiser
Le tableau des formations montre ce qui est à jour, à refaire ou manquant. Un nouvel arrivant est accompagné et formé avant de travailler seul.

## Garder la preuve
Date, durée, contenu, formateur, participants et leurs signatures.

## Vérifier
Questionnaire, exercice ou observation. Si ce n'est pas acquis, la formation est reprise. Au quotidien, chaque responsable vérifie le travail comme indiqué dans la fiche de poste.

## Mettre à jour les contenus
Une fois par an, et après un problème, une nouvelle loi ou un nouveau produit.`],
['PRO-16', 'Vérifier notre propre travail', 'Audits internes', 'Mode de travail', 'Qualité', T, `## Le programme
Une fois par an, un seul document vérifie tout le système. Il compte onze étapes. Le risque de chaque étape est noté : quand il est fort, on regarde au moins deux exemples. Un problème grave ou un grand changement conduit à refaire l'étape concernée plus tôt.

## L'auditeur
Il connaît la méthode et le sujet. Il ne vérifie jamais son propre travail. Dans une petite équipe, on échange les étapes ou on appelle une personne extérieure.

## Pendant l'audit
1. Choisir de vrais dossiers : une demande, un fournisseur, un produit, un problème.
2. Faire le test de traçabilité et chronométrer. Appeler la permanence hors des heures de bureau.
3. Parler avec les personnes et regarder leur travail.
4. Répondre à chaque point : conforme, écart ou sans objet.
5. Écrire ce qui a été vu, même quand tout va bien.

## Après
Le résultat est présenté à la direction et aux responsables. Chaque écart devient un problème avec une cause, une action, un responsable et une date.`],
['PRO-17', 'Se tenir informé', 'Direction', 'Mode de travail', 'Qualité', 'Qualité,Achats,Direction', `## Ce que nous suivons
Lois des pays d'achat et de vente, alertes sanitaires, fraudes, recherche, guides de bonnes pratiques, versions des référentiels de nos clients et de notre certification.

## Où
- Journal officiel et sites des autorités.
- Alertes européennes (RASFF).
- Fédération professionnelle, laboratoire, clients et fournisseurs.

## Rythme
{{Qualité}} regarde ces sources chaque semaine et note ce qui nous concerne.

## Décider
Pour chaque information : qui est touché ? que faut-il changer ? qui prévenir ? Les études de risques, le plan de contrôle, les spécifications et les formations sont mis à jour si besoin.`],
['PRO-18', 'Piloter : objectifs, équipe, revue annuelle', 'Direction', 'Mode de travail', 'Direction', T, `## Objectifs
La direction choisit quelques objectifs mesurables tirés de notre engagement. Ils sont présentés à l'équipe et suivis tous les trois mois. Un objectif manqué conduit à une action.

## Informer l'équipe
Une information sur la sécurité, la qualité ou l'authenticité d'un produit est transmise le jour même aux personnes concernées, qui confirment l'avoir lue. Une réunion courte a lieu chaque mois.

## Moyens
Chaque demande de moyens reçoit une réponse écrite de la direction.

## Culture de sécurité
Une courte enquête est faite chaque année. Les résultats et les suites sont partagés avec toute l'équipe.

## Revue annuelle
La direction réunit l'équipe au moins une fois par an, et plus tôt en cas de grand changement. Elle examine les audits, les clients, les produits, les fournisseurs, les actions, les objectifs, la culture, les risques, les changements et les moyens. Elle décide des améliorations et vérifie l'année suivante qu'elles ont été faites.

## Prévenir l'organisme certificateur
Changement de nom ou d'adresse : dès qu'il est connu. Rappel : trois jours ouvrés au plus. {{Direction}} en est responsable.`],
['MOD-01', 'Questionnaire fournisseur', 'Fournisseurs', 'Modèle', 'Achats', 'Achats,Qualité', `Merci de répondre et de joindre les preuves. Si une question ne vous concerne pas, dites pourquoi.

## Votre entreprise
- Nom, numéro d'enregistrement et adresse du siège :
- Adresse de chaque site qui fabrique ou stocke nos produits :
- Activité, nombre de salariés, numéro d'agrément :
- Contact qualité :
- Numéro d'urgence, nuit et week-end :

## Certificats
| Référentiel | Site | Produits couverts | Date de fin |
|  |  |  |  |

## Sécurité des produits
- Avez-vous une étude des risques (HACCP pour l'alimentaire) ? Date de la dernière revue ?
- Quels sont vos points critiques et leurs limites ?
- Quels allergènes sont présents sur le site et sur la ligne ? Comment évitez-vous les mélanges ?
- Comment évitez-vous les corps étrangers ?
- Utilisez-vous des OGM, des nanomatériaux ou un traitement ionisant ?
- Comment bloquez-vous un produit douteux ?

## Matières et origine
- Pays d'origine de chaque matière principale :
- Comment choisissez-vous vos propres fournisseurs ?

## Traçabilité et retrait
- En combien de temps retrouvez-vous un lot ? Date et résultat du dernier test ?
- Avez-vous fait un retrait ou un rappel ces trois dernières années ? Pourquoi ?

## Fraude et malveillance
- Avez-vous étudié ces risques ? Joindre l'étude et le plan, ou un résumé.
- Qui en est responsable ?
- Comment contrôlez-vous les accès, les visiteurs et les chargements ?

## Production et analyses
- Sous-traitez-vous une partie de la fabrication, du stockage ou du transport ? À qui ?
- Quelles analyses faites-vous, à quel rythme, dans quel laboratoire accrédité ?
- Combien de réclamations avez-vous reçues sur ce produit en un an ?

## Emballage
- Quels matériaux touchent le produit ? Joindre la déclaration de conformité.

## Conditions sociales et environnement
- Quelles règles appliquez-vous ? Avez-vous été audité sur ce sujet ?

Nom, fonction, date et signature :`],
['MOD-02', 'Engagement qualité du fournisseur', 'Fournisseurs', 'Modèle', 'Achats', 'Achats,Qualité', `Le fournisseur s'engage envers {{societe}} à :

## Produit
- Respecter la spécification signée et la loi des pays de vente.
- Ne rien changer (recette, origine, site, procédé, emballage) sans accord écrit préalable.
- Ne pas sous-traiter sans accord.

## Système
- Tenir à jour son étude des risques, sa traçabilité et ses certificats.
- Annoncer aussitôt la suspension ou la perte d'un certificat.
- Étudier les risques de fraude et de malveillance, nommer un responsable et appliquer un plan.
- Respecter les droits des travailleurs et limiter son effet sur l'environnement.
- Envoyer chaque année les pièces demandées, avec leurs mises à jour.

## En cas de problème
- Isoler, marquer et bloquer tout produit douteux.
- Prévenir dans l'heure en cas de danger, et sous 24 heures pour tout autre écart.
- Corriger tout de suite, puis transmettre la cause et les actions sous dix jours ouvrés.
- Aider à retrouver un lot à toute heure.

## Contrôles
- Garder les échantillons et enregistrements convenus.
- Accepter un audit de {{societe}} ou de son client.

Contact d'urgence du fournisseur, jour et nuit :
Nom, fonction, date et signature :`],
['MOD-03', 'Cahier des charges transport et stockage', 'Livraisons', 'Modèle', 'Logistique', 'Logistique,Achats', `## Produits et températures
Liste des produits, température à respecter, relevés à conserver et à transmettre.

## Propreté
Nettoyage enregistré, absence d'odeur, d'humidité et de nuisibles. Produits interdits dans le même chargement.

## Protection
Accès contrôlé, portes fermées, scellés, stationnement surveillé. Étude des risques de malveillance et responsable nommé.

## Manutention
Palettes filmées en trois tours au moins, pas de carton qui dépasse, hauteur maximale respectée.

## Lots
Numéro de lot noté à l'entrée et à la sortie. Premier périmé, premier sorti.

## Blocage
Zone séparée, marquage, confirmation écrite le jour même. Sortie seulement avec notre accord signé.

## Incident
Le conducteur ne remet jamais en route un produit douteux sans notre réponse.

## Sous-traitance
Interdite sans accord écrit. Les mêmes règles s'appliquent.

## Alerte
Accident, vol, retard ou écart de température : appel immédiat, puis écrit.

Date et signatures :`],
['MOD-04', 'Déclaration de conformité d’un emballage', 'Produits', 'Modèle', 'Qualité', 'Qualité,Achats', `- Fabricant de l'emballage et adresse :
- Référence et description :
- Emballage et matériaux, encre, colle et joint compris :
- Matière recyclée ou biosourcée, part et origine :
- Produits permis : secs, gras, acides, liquides :
- Températures et durée de contact :
- Pays et textes de loi respectés :
- Substances limitées et résultats de migration :
- Barrière prévue entre un matériau et le produit, si besoin :
- Preuves disponibles, laboratoire et date :
- Numéro permettant de retrouver le lot d'emballage :

Toute modification est annoncée avant livraison.
Nom, fonction, date et signature :`],
['MOD-05', 'Accord du client pour un fournisseur sans certificat', 'Clients', 'Modèle', 'Achats', 'Achats,Qualité', `Le client déclare savoir que le fournisseur du produit indiqué ne possède pas de certificat reconnu couvrant cette activité, et accepte expressément les conditions ci-dessous.

- Produit :
- Référence du fournisseur (nom ou code) :
- Raison :
- Dernier audit sur place, date et résultat :
- Contrôles renforcés prévus et rythme :
- Certification prévue, et pour quand :
- Valable du … au … :

Cet accord concerne seulement ce produit et ce fournisseur. Il s'arrête à la date de fin, ou plus tôt si un contrôle est mauvais.
Nom, fonction, date et signature du client :`],
['MOD-06', 'Avis de retrait ou de rappel', 'Crise', 'Modèle', 'Qualité', 'Qualité,Direction', `URGENT : retrait d'un produit

- Produit, marque et format :
- Numéros de lot et dates :
- Problème et danger possible :
- Quantité que vous avez reçue :

## Que faire maintenant
1. Arrêter la vente et l'utilisation.
2. Mettre le stock à part et le marquer « bloqué ».
3. Prévenir vos propres clients s'ils l'ont reçu.
4. Répondre aujourd'hui avec la quantité restante, même si elle est nulle.

## Pour le consommateur, si besoin
Ne pas consommer. Rapporter le produit au magasin. En cas de symptômes, voir un médecin et parler de ce produit.

Contact jour et nuit : {{Qualité}}`],
['MOD-07', 'Information d’un client sur un problème', 'Clients', 'Modèle', 'Qualité', 'Qualité,Achats', `Bonjour,

Nous vous informons d'un problème sur le produit suivant.
- Produit et lots :
- Ce que nous savons, et qui l'a constaté :
- Risque possible pour la santé ou la loi :
- Ce que nous avons déjà fait :
- Ce que nous vous demandons :
- Date de notre prochain message :

{{Qualité}}, {{societe}}`],
['MOD-08', 'Accueil d’un nouveau salarié', 'Équipe', 'Modèle', 'Direction', 'Direction,Qualité', `## Premier jour
- Présenter l'équipe, les suppléants et la permanence.
- Lire « Notre engagement » et « Comment nous travaillons ».
- Donner les accès nécessaires, et seulement ceux-là.

## Première semaine
- Lire et signer la fiche de poste.
- Suivre les formations prévues pour le poste.
- Traiter un dossier réel avec un collègue.
- Savoir bloquer un produit et noter une réclamation.

## Après un mois
- Vérifier que c'est acquis. Reprendre ce qui ne l'est pas.

## Au départ d'une personne
- Transmettre ses dossiers et nommer un remplaçant.
- Retirer ses accès le jour même.
- Mettre à jour l'organigramme et les contacts.`],
];

export function documentsDemo(fige: (t: string) => string): DocumentSysteme[] {
  return TEXTES.map(([code, titre, sujet, genre, responsable, pour, texte], i) => {
    const auteur = responsable === 'Qualité' || responsable === 'Direction' ? 'Karim Benali' : responsable === 'Achats' ? 'Sofia Lopez' : 'Hugo Petit';
    const roles = pour.split(',');
    const d: DocumentSysteme = {
      id: code, code, titre, sujet, genre, responsable, pour: roles, revue: j(code === 'PRO-05' ? 18 : 90 + ((i * 37) % 200)),
      versions: [{ n: 1, etat: 'En vigueur', texte, fige: fige(texte), motif: 'Première version', auteur, date: j(-220), approuvePar: 'Claire Morel', approuveLe: j(-215) }],
      lus: roles.map((r) => ({ qui: { Direction: 'cm', Qualité: 'kb', Achats: 'sl', Logistique: 'hp' }[r]!, version: 1, date: j(-200) })),
    };
    if (code === 'MOD-03') { // Suite de la réclamation P-018 : le filmage a été ajouté.
      const avant = texte.replace('Palettes filmées en trois tours au moins, pas', 'Pas');
      d.versions = [{ ...d.versions[0], etat: 'Archivé', texte: avant, fige: fige(avant) }, { n: 2, etat: 'En vigueur', texte, fige: fige(texte), motif: 'Ajout du filmage des palettes après une réclamation', auteur, date: j(-22), approuvePar: 'Claire Morel', approuveLe: j(-21) }];
      d.lus = [{ qui: 'hp', version: 2, date: j(-20) }];
    }
    return d;
  });
}

/** Système neuf : tous les textes sont des brouillons à relire et à approuver. */
export const documentsNeufs = (): DocumentSysteme[] => TEXTES.map(([code, titre, sujet, genre, responsable, pour, texte]) => ({ id: code, code, titre, sujet, genre, responsable, pour: pour.split(','), revue: j(0), lus: [], versions: [{ n: 1, etat: 'Brouillon', texte, motif: 'Texte de départ à adapter', auteur: 'Texte de départ', date: j(0) }] }));
