# Architecture du module

## Chargement

`index.html` charge des scripts classiques dans un ordre imposé :

1. `fr.js`, `i18n.js` : traductions et unités.
2. `resource-core.js` : validation et normalisation des ressources.
3. `bootstrap.js` : état, stockage local, utilitaires DOM, rendu initial.
4. `range-geometry.js`, `whiteboard.js` : géométrie et éditeur de terrain.
5. `rally-geometry.js`, `rally.js` : interpolation et éditeur d’animation.
6. `resources.js` : export PNG/HTML et échanges avec l’application parente.

Il n’y a ni bundler ni framework. Plusieurs scripts partagent les variables globales `state`, `render`, `save` et `court`. `whiteboard.js` puis `rally.js` enrichissent le rendu ; `resources.js` ajoute les commandes d’export. Un passage aux modules ES doit donc être conçu explicitement, pas seulement changer les balises script.

## Fichiers à modifier selon le sujet

| Sujet | Fichiers |
|---|---|
| Joueurs, sélection, postures, déplacement, annotations | `whiteboard.js`, `whiteboard.css` |
| Zones de service et d’attaque | `range-geometry.js`, `whiteboard.js` |
| Étapes, lecture, vitesse, contrôles d’animation | `rally.js`, `rally.css` |
| Interpolation entre étapes | `rally-geometry.js` |
| Contrat de ressource et validation | `resource-core.js` |
| Téléchargements et pont iframe | `resources.js` |
| Apparence et mise en page | `standalone.css`, `club.css`, puis styles historiques |
| Traduction | `fr.js`, `i18n.js` |

## Données et géométrie

Les coordonnées du terrain utilisent **50 unités par mètre**, avec un filet au centre `(500, 500)`. La vue globale couvre 1000 unités ; la vue rapprochée par défaut 500. Ne pas confondre ces coordonnées avec les pixels CSS.

`state.whiteboard` contient les tokens, annotations, équipe attaquante et paramètres des zones. `state.rally` contient les images clés et paramètres de lecture. Une ressource version 1 contient `kind`, `theme`, `view`, `board` et, pour une animation, `frames`. Consulter `resource-core.js` pour les limites et valeurs acceptées ; valider tout import via `OrbitTactics.validate`.

`window.RoundnetBoard` expose notamment `snapshot`, `load`, `preview`, `range` et `setView`. Les tests `test_tactics.cjs` servent d’exemples d’utilisation sans DOM réel.

## Intégration dans Orbit

Le parent et l’iframe s’échangent `orbit-tactic-ready`, `orbit-tactic-request-ready`, `orbit-tactic-load` et `orbit-tactic-save` par `postMessage`. Les contrôles d’origine et de source dans `resources.js` doivent rester en place. Le mode `?viewer` et les exports HTML sont en lecture seule. Le parent assure l’enregistrement distant ; ce dépôt n’embarque pas ce parent ni son accès aux données.

## Tests et limites

`test_tactics.cjs` utilise un contexte VM avec DOM simulé : géométrie, migration de balle, orientation, postures et paramètres. `test_resources.cjs` vérifie la validation des snapshots et chemins d’animation. Ces tests ne remplacent pas les contrôles visuels, tactiles, des téléchargements ou de la persistance dans un navigateur.

La feuille de styles garde des règles historiques de la démonstration ; leur nettoyage doit se faire progressivement. Le refactoring en modules indépendants, l’accessibilité et la sauvegarde rééditable JSON sont des pistes, pas des fonctionnalités promises dans cette version.
