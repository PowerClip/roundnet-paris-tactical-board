# Brief de contribution · Tableau tactique

## Objectif

Améliorer la qualité du code, la fluidité et l’ergonomie du tableau tactique Roundnet Paris, en gardant les comportements utiles aux coachs et les animations existantes lisibles.

## Périmètre livré

Copie autonome et modifiable du module tactique, son éditeur d’animations, ses styles, ses traductions et ses tests. Les adhérents, présences, appariements, données d’entraînement et accès administrateur sont hors périmètre.

## Parcours principaux à préserver

- Vue « autour du filet » par défaut.
- Joueurs A1/A2 et B1/B2, équipe attaquante sélectionnable, postures adaptées.
- Balle unique et bouton visible pour afficher/masquer la zone d’attaque.
- Géométrie des services tenant compte de la main ; angles réglables en mode avancé.
- Étapes d’animation accessibles, vitesse et suppression d’étape faciles à trouver.
- Export d’animation partageable et compatibilité des ressources existantes.

## Travail proposé

1. Lire l’architecture, lancer les tests, vérifier les parcours manuels.
2. Identifier un problème précis et joindre un exemple reproductible.
3. Proposer une petite amélioration avec tests adaptés ; éviter une réécriture globale sans discussion.
4. Livrer par pull request avec avant/après et limites connues.

## Critères d’acceptation

Démarrage local documenté, tests verts, absence d’erreurs JavaScript sur les parcours vérifiés, édition et lecture d’une animation conservées, export HTML utilisable et pas de dépendance aux données du club. Les changements doivent rester réintégrables dans `orbit-coach/tactics/` après revue.
