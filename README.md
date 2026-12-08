# Roundnet Paris · Tableau tactique

Version autonome du tableau tactique et de son éditeur d’animations, extraite d’Orbit Coach le **8 décembre 2026**. Ce dépôt sert à expérimenter et proposer des améliorations sur une copie indépendante.

## Démarrer en deux minutes

Prérequis : **Python 3** pour le serveur local et **Node.js 18 ou plus** pour les tests. Aucune dépendance npm à installer.

```sh
git clone https://github.com/PowerClip/roundnet-paris-tactical-board.git
cd roundnet-paris-tactical-board
npm start
```

Ouvrir **http://127.0.0.1:8080/?lang=fr**. Si Python n’est pas disponible, utiliser un serveur statique comme Live Server dans l’éditeur. Servir ce dossier seul. Éviter `file://`, notamment pour le téléchargement des animations.

```sh
npm test
```

## Ce qui fonctionne

- Déplacement des quatre joueurs et de la balle, orientation, postures et réglages avancés.
- Équipe attaquante/défensive, zones de service et d’attaque, thèmes intérieur/extérieur.
- Annotations et création d’étapes d’animation, lecture, vitesse et téléchargement HTML autonome.
- Sauvegarde du brouillon dans le navigateur, sous `orbit-coach-tactics-v1`.

Les joueurs sont des repères fictifs A1, A2, B1 et B2. Le module ne contient aucune liste d’adhérents, donnée de séance, connexion Supabase ou clé d’accès. Les modifications restent dans cette copie ; elles ne sont pas déployées sur le site du club.

## Sauvegarde et partage

Le navigateur conserve le brouillon localement. Pour partager une animation lisible, utiliser **Télécharger l’animation HTML** dans le mode animation, avec au moins deux étapes. Le fichier téléchargé est un lecteur, pas une sauvegarde rééditable. Le bouton **Télécharger l’image PNG** exporte une image du terrain. La bibliothèque de ressources du club nécessite l’intégration iframe d’Orbit et n’est pas incluse ici.

Les polices Google sont optionnelles et demandent Internet ; des polices de secours prennent le relais. Les calculs de zones sont indicatifs, pas une simulation physique complète.

## Pour contribuer

Lire [CONTRIBUTING.md](CONTRIBUTING.md), puis [ARCHITECTURE.md](ARCHITECTURE.md). Le [brief de travail](BRIEF.md) résume les objectifs et points de contrôle.

Le dépôt est privé : un accès GitHub est nécessaire. Chaque développeur peut cloner le dépôt, créer une branche et ouvrir une pull request. Si les forks privés sont autorisés pour son compte, il peut aussi travailler dans son fork. L’accès à ce dépôt ne donne aucun accès à la plateforme en ligne.

## Origine et droits

Source : sous-dossier `tactics/` d’Orbit Coach, avec les tests tactiques correspondants. Les chemins des tests ont été adaptés à cette extraction à plat. Deux références à des fonds d’écran inutilisés de l’ancien tableau de bord ont été retirées. Le lien vers la bibliothèque Orbit a été remplacé, en mode autonome uniquement, par le téléchargement PNG existant. L’export HTML embarque une liste explicite des fichiers du module, afin d’exclure les scripts injectés par des extensions du navigateur. Les comportements du tableau tactique sont conservés.

Aucune licence open source n’est attribuée par cette extraction. Ce partage privé est destiné au travail de contribution demandé par le responsable du projet. Les droits sur les marques et éléments visuels existants restent à leurs titulaires.
