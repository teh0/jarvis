# 04: Le kit de base — bouton, pastille, point d'état, progression, logo, disque

**What to build:** une seule version de chaque élément de base, construite sur shadcn et sur les rôles : le bouton (principal, secondaire, danger, discret ; tailles fixes, arrondi 8), la pastille, le point d'état, la barre de progression, le logo Jarvis (celui de l'icône de l'app) et le disque d'un personnage. Tous les écrans passent dessus : les boutons faits main, les ~15 pastilles, les 26 points d'état, les ~9 barres et les 6 logos disparaissent. L'environnement de test des composants est posé ici, et chaque pièce a son test de rendu (elle s'affiche, réagit au clic et au clavier, n'utilise que des rôles).

**Blocked by:** 02, 03.

**Status:** ready-for-agent

- [ ] Les captures comparées passent à 0 pixel changé, ou chaque différence est un alignement voulu sur la pièce unique, montré à Theo.
- [ ] Le compteur « boutons faits main » tombe à 0 et est abaissé ; les anciens composants de pastille, de point, de barre et de logo sont supprimés.
- [ ] Chaque pièce du kit a un test de rendu qui passe.
- [ ] Si le ticket ne tient pas dans une fenêtre, l'agent s'arrête sur un état vert et note ce qui reste.
