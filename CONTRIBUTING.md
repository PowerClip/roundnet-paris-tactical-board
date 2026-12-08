# Travailler sur sa version

1. Cloner le dépôt après acceptation de l’accès GitHub.
2. Créer une branche : `git switch -c amelioration/nom-court`.
3. Lancer `npm start`, modifier les fichiers et actualiser la page.
4. Lancer `npm test` puis suivre la vérification manuelle ci-dessous.
5. Faire un commit, pousser sa branche et ouvrir une pull request vers `main`.

```sh
git add whiteboard.js whiteboard.css
git commit -m "Améliore la sélection des joueurs"
git push -u origin amelioration/nom-court
```

La pull request doit expliquer le problème, le résultat, les contrôles réalisés et joindre une capture ou une courte vidéo. Limiter chaque proposition à un sujet. Les sources sont actuellement compactes : éviter de reformater tous les fichiers dans la même modification fonctionnelle.

## Vérification manuelle avant livraison

- Déplacer chaque joueur et la balle ; changer la posture et l’équipe attaquante.
- Vérifier service main gauche/droite, cut/reverse et affichage des zones.
- Créer au moins trois étapes, déplacer les joueurs entre elles, lire, mettre en pause et changer la vitesse.
- Supprimer une étape, vérifier annulation si disponible, puis recharger le brouillon.
- Télécharger l’animation HTML et la lire dans un autre onglet.
- Vérifier le clavier, un écran étroit et la tablette ; signaler les limites observées.

## Réintégration dans Orbit

Le mainteneur relit la pull request. Les fichiers du module correspondent aux mêmes noms dans `orbit-coach/tactics/`. Les tests à plat de ce dépôt doivent retrouver le préfixe `tactics/` dans la plateforme. Ne pas recopier ce README, le package ou les tests adaptés sur les fichiers homonymes d’Orbit.

Avant publication sur le site du club, tester également l’iframe, l’enregistrement d’une ressource, la relecture d’une ancienne animation et la politique CSP de production. Une validation locale ne prouve pas cette intégration. Aucun déploiement automatique n’est configuré par ce dépôt.
