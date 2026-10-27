# 02: Le ménage — code mort, galerie Système, shadcn libéré du bureau

**What to build:** l'interface ne garde que ce qu'elle affiche. Les fichiers inatteignables et les exports morts partent (l'ancien bureau, le gestionnaire de fenêtres et son test, les gadgets du bureau, les primitives shadcn inutilisées), la galerie « Système » et ses clés de traduction aussi. Les primitives shadcn ne dépendent plus de l'ancien bureau : l'aiguillage `desktopSurface` passe dans un module neutre, les menus ont un seul style, et les popups perdent la barre de titre XP pour un cadre façon Discord (titre, croix, sans « Fermer » écrit en dur).

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] Les captures comparées passent à 0 pixel changé sur tous les écrans, sauf ceux qui montrent une popup.
- [ ] Les popups changées sont montrées à Theo en avant/après, et il les valide.
- [ ] Les compteurs du gardien « fichiers inatteignables » et « exports morts » tombent à 0 et sont abaissés ; plus aucune primitive shadcn n'importe l'ancien bureau.
- [ ] Les tests et la vérification de types passent ; l'app se lance dans le Jarvis d'essai sans erreur en console.
